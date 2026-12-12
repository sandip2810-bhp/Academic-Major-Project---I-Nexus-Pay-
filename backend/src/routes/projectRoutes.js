const express = require('express');
const crypto = require('crypto');
const prisma = require('../config/db');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { verifyDeliverableWithAI } = require('../services/aiVerifier');

const router = express.Router();

// 1. GET /api/projects - Sabhi projects list karo (Marketplace + User dashboard)
router.get('/', protect, async (req, res) => {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true, trustScore: true, verified: true } },
        freelancer: { select: { id: true, name: true, trustScore: true, verified: true } },
        submissions: { orderBy: { createdAt: 'desc' } },
        transactions: { orderBy: { createdAt: 'desc' } },
      },
    });
    res.json(projects);
  } catch (error) {
    console.error('Fetch projects error:', error);
    res.status(500).json({ message: 'Failed to load projects' });
  }
});

// 2. POST /api/projects - Client naya project brief create karega
router.post('/', protect, authorizeRoles('CLIENT', 'ADMIN'), async (req, res) => {
  try {
    const { title, description, acceptanceCriteria, budget } = req.body;

    if (!title || !description || !acceptanceCriteria || !budget) {
      return res.status(400).json({ message: 'All project fields and budget are required' });
    }

    const project = await prisma.project.create({
      data: {
        title,
        description,
        acceptanceCriteria,
        budget: parseFloat(budget),
        clientId: req.user.id,
      },
    });

    res.status(201).json(project);
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ message: 'Failed to create project' });
  }
});

// 3. POST /api/projects/:id/fund - Escrow mein payment lock karo
router.post('/:id/fund', protect, authorizeRoles('CLIENT', 'ADMIN'), async (req, res) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (project.clientId !== req.user.id) {
      return res.status(403).json({ message: 'Only the project owner can fund escrow' });
    }
    if (project.escrowStatus === 'LOCKED' || project.escrowStatus === 'RELEASED') {
      return res.status(400).json({ message: 'Escrow is already funded' });
    }

    // Simulated Polygon / Razorpay Escrow Lock Transaction Hash
    const txHash = req.body.gatewayRef || `0x${crypto.randomBytes(16).toString('hex')}`;

    const [updatedProject] = await prisma.$transaction([
      prisma.project.update({
        where: { id: project.id },
        data: {
          status: 'FUNDED_IN_ESCROW',
          escrowStatus: 'LOCKED',
          escrowTxHash: txHash,
        },
      }),
      prisma.transaction.create({
        data: {
          projectId: project.id,
          amount: project.budget,
          type: 'ESCROW_LOCK',
          gatewayRef: txHash,
          status: 'SUCCESS',
        },
      }),
    ]);

    res.json({
      message: 'Funds locked safely in TrustPay Escrow',
      project: updatedProject,
    });
  } catch (error) {
    console.error('Escrow fund error:', error);
    res.status(500).json({ message: 'Failed to lock escrow funds' });
  }
});

// 4. POST /api/projects/:id/accept - Freelancer funded project claim karega
router.post('/:id/accept', protect, authorizeRoles('FREELANCER'), async (req, res) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (project.escrowStatus !== 'LOCKED') {
      return res.status(400).json({ message: 'Project must be funded in escrow before accepting' });
    }
    if (project.freelancerId) {
      return res.status(400).json({ message: 'Project already assigned to a freelancer' });
    }

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: { freelancerId: req.user.id },
    });

    res.json({ message: 'Project accepted successfully', project: updated });
  } catch (error) {
    console.error('Accept project error:', error);
    res.status(500).json({ message: 'Failed to accept project' });
  }
});

// 5. POST /api/projects/:id/submit - Work submit -> Gemini AI Check -> Auto Smart Release
router.post('/:id/submit', protect, authorizeRoles('FREELANCER'), async (req, res) => {
  try {
    const { workSummary, deliverableUrl } = req.body;
    if (!workSummary) {
      return res.status(400).json({ message: 'Work summary is required' });
    }

    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (project.freelancerId !== req.user.id) {
      return res.status(403).json({ message: 'You are not assigned to this project' });
    }
    if (project.escrowStatus !== 'LOCKED') {
      return res.status(400).json({ message: 'Escrow is not currently locked' });
    }

    // Step A: Gemini AI se deliverable verify karwao
    const aiResult = await verifyDeliverableWithAI({
      title: project.title,
      description: project.description,
      acceptanceCriteria: project.acceptanceCriteria,
      workSummary,
      deliverableUrl,
    });

    const isApproved = aiResult.matchScore >= 80;

    // Step B: Submission save karo
    const submission = await prisma.submission.create({
      data: {
        projectId: project.id,
        freelancerId: req.user.id,
        workSummary,
        deliverableUrl,
        aiMatchScore: aiResult.matchScore,
        aiFeedback: aiResult.feedback,
        isApproved,
      },
    });

    // Step C: Agar Match Score >= 80 -> Smart Contract / Escrow Release + Trust Score +5
    if (isApproved) {
      const releaseRef = `0xREL_${crypto.randomBytes(12).toString('hex')}`;

      await prisma.$transaction([
        prisma.project.update({
          where: { id: project.id },
          data: {
            status: 'COMPLETED',
            escrowStatus: 'RELEASED',
          },
        }),
        prisma.transaction.create({
          data: {
            projectId: project.id,
            amount: project.budget,
            type: 'ESCROW_RELEASE',
            gatewayRef: releaseRef,
            status: 'SUCCESS',
          },
        }),
        prisma.user.update({
          where: { id: req.user.id },
          data: { trustScore: { increment: 5 } },
        }),
        prisma.trustLog.create({
          data: {
            userId: req.user.id,
            change: 5,
            reason: `AI Verified Delivery (${aiResult.matchScore}% match) on "${project.title}"`,
          },
        }),
      ]);

      return res.json({
        message: 'AI Verification Passed! Escrow funds released & Trust Score increased (+5).',
        approved: true,
        submission,
      });
    }

    // Step D: Agar Match Score < 80 -> Revision needed
    await prisma.project.update({
      where: { id: project.id },
      data: { status: 'UNDER_REVIEW' },
    });

    return res.json({
      message: `AI Match Score is ${aiResult.matchScore}% (minimum 80% required). Please revise and resubmit.`,
      approved: false,
      submission,
    });
  } catch (error) {
    console.error('Submit delivery error:', error);
    res.status(500).json({ message: 'Failed to process submission' });
  }
});

// 6. POST /api/projects/:id/dispute - Client ya Freelancer dispute raise karega
router.post('/:id/dispute', protect, async (req, res) => {
  try {
    const { reason } = req.body;
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) return res.status(404).json({ message: 'Project not found' });

    if (project.clientId !== req.user.id && project.freelancerId !== req.user.id) {
      return res.status(403).json({ message: 'Only project participants can raise a dispute' });
    }
    if (project.escrowStatus !== 'LOCKED') {
      return res.status(400).json({ message: 'Disputes can only be raised while escrow is LOCKED' });
    }

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: { status: 'DISPUTED' },
    });

    res.json({
      message: `Dispute raised${reason ? `: ${reason}` : ''}. Escalated to TrustPay Admin.`,
      project: updated,
    });
  } catch (error) {
    console.error('Dispute error:', error);
    res.status(500).json({ message: 'Failed to raise dispute' });
  }
});

// 7. POST /api/projects/:id/resolve - Admin dispute settle karega (RELEASE ya REFUND)
router.post('/:id/resolve', protect, authorizeRoles('ADMIN'), async (req, res) => {
  try {
    const { decision } = req.body; // "RELEASE" or "REFUND"
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (project.escrowStatus !== 'LOCKED') {
      return res.status(400).json({ message: 'Escrow is not locked' });
    }

    const isRelease = decision === 'RELEASE';
    const refHash = `0xADM_${crypto.randomBytes(10).toString('hex')}`;

    const ops = [
      prisma.project.update({
        where: { id: project.id },
        data: {
          status: isRelease ? 'COMPLETED' : 'OPEN',
          escrowStatus: isRelease ? 'RELEASED' : 'REFUNDED',
        },
      }),
      prisma.transaction.create({
        data: {
          projectId: project.id,
          amount: project.budget,
          type: isRelease ? 'ADMIN_ESCROW_RELEASE' : 'ADMIN_ESCROW_REFUND',
          gatewayRef: refHash,
          status: 'SUCCESS',
        },
      }),
    ];

    if (project.freelancerId) {
      ops.push(
        prisma.user.update({
          where: { id: project.freelancerId },
          data: { trustScore: { increment: isRelease ? 3 : -10 } },
        }),
        prisma.trustLog.create({
          data: {
            userId: project.freelancerId,
            change: isRelease ? 3 : -10,
            reason: isRelease
              ? `Admin resolved dispute in favor of Freelancer on "${project.title}"`
              : `Admin refunded escrow to Client due to dispute on "${project.title}"`,
          },
        })
      );
    }

    await prisma.$transaction(ops);

    res.json({
      message: isRelease
        ? 'Admin released escrow funds to Freelancer.'
        : 'Admin refunded escrow funds back to Client.',
    });
  } catch (error) {
    console.error('Resolve dispute error:', error);
    res.status(500).json({ message: 'Failed to resolve dispute' });
  }
});

module.exports = router;