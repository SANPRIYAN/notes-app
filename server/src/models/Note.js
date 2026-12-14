import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 140,
      default: '',
    },
    content: {
      type: String,
      maxlength: 20000,
      default: '',
    },
    tag: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 32,
      default: 'general',
    },
    pinned: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

noteSchema.index({ userId: 1, pinned: -1, updatedAt: -1 });

export function serializeNote(note) {
  return {
    id: String(note._id),
    title: note.title || '',
    content: note.content || '',
    tag: note.tag || 'general',
    pinned: Boolean(note.pinned),
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}

export const Note = mongoose.models.Note || mongoose.model('Note', noteSchema);
