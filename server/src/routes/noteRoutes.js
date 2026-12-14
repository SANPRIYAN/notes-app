import express from 'express';
import mongoose from 'mongoose';
import { Note, serializeNote } from '../models/Note.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeTag(raw) {
  if (typeof raw !== 'string') return 'general';
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 32);
  return cleaned || 'general';
}

router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';
    const pinnedOnly = req.query.pinned === 'true';

    const filter = { userId: req.user._id };
    if (pinnedOnly) {
      filter.pinned = true;
    }
    if (tag && tag !== 'all') {
      filter.tag = tag;
    }
    if (q) {
      const pattern = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: pattern }, { content: pattern }, { tag: pattern }];
    }

    const [notes, meta] = await Promise.all([
      Note.find(filter).sort({ pinned: -1, updatedAt: -1 }).lean(),
      Note.aggregate([
        { $match: { userId: req.user._id } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            pinned: { $sum: { $cond: ['$pinned', 1, 0] } },
            tags: { $addToSet: '$tag' },
          },
        },
      ]),
    ]);

    const summary = meta[0] || { total: 0, pinned: 0, tags: [] };
    const tags = (summary.tags || []).filter(Boolean).sort((a, b) => a.localeCompare(b));

    return res.json({
      notes: notes.map(serializeNote),
      counts: {
        total: summary.total || 0,
        pinned: summary.pinned || 0,
      },
      tags,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
    const content = typeof req.body?.content === 'string' ? req.body.content.slice(0, 20000) : '';
    const tag = normalizeTag(req.body?.tag);
    const pinned = Boolean(req.body?.pinned);

    if (!title && !content.trim()) {
      return res.status(400).json({ message: 'Write a title or message before saving your note.' });
    }

    const note = await Note.create({
      userId: req.user._id,
      title,
      content,
      tag,
      pinned,
    });

    return res.status(201).json({ note: serializeNote(note) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid note ID.' });
    }

    const note = await Note.findOne({ _id: id, userId: req.user._id });
    if (!note) {
      return res.status(404).json({ message: 'Note not found.' });
    }

    if (req.body?.title !== undefined) {
      note.title = typeof req.body.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
    }
    if (req.body?.content !== undefined) {
      note.content = typeof req.body.content === 'string' ? req.body.content.slice(0, 20000) : '';
    }
    if (req.body?.tag !== undefined) {
      note.tag = normalizeTag(req.body.tag);
    }
    if (req.body?.pinned !== undefined) {
      note.pinned = Boolean(req.body.pinned);
    }

    if (!note.title && !note.content.trim()) {
      return res.status(400).json({ message: 'A note needs either a title or message content.' });
    }

    await note.save();
    return res.json({ note: serializeNote(note) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid note ID.' });
    }

    const deleted = await Note.findOneAndDelete({ _id: id, userId: req.user._id }).lean();
    if (!deleted) {
      return res.status(404).json({ message: 'Note not found.' });
    }

    return res.json({ deletedId: id });
  } catch (err) {
    return next(err);
  }
});

export default router;
