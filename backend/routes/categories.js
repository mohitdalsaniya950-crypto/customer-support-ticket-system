import express from 'express';
import Category, { DEFAULT_CATEGORIES } from '../models/Category.js';
import { protect, allowRoles } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';

const router = express.Router();
router.use(protect);

router.get('/', asyncHandler(async (req, res) => {
  const query = req.user.role === 'admin'
    ? {}
    : { isActive: true };
  const categories = await Category.find(query).sort({ name: 1 });
  const existing = new Set(categories.map(category => category.name.toLowerCase()));
  const defaults = DEFAULT_CATEGORIES
    .filter(name => !existing.has(name.toLowerCase()))
    .map(name => ({ id: `default:${name}`, name, description: '', isActive: true, isSystem: true }));
  res.json([...defaults, ...categories]);
}));

router.post('/', allowRoles('admin'), asyncHandler(async (req, res) => {
  const { name, description } = req.body || {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60)
    return res.status(400).json({ message: 'Category name must be between 2 and 60 characters.' });
  if (DEFAULT_CATEGORIES.some(value => value.toLowerCase() === name.trim().toLowerCase()))
    return res.status(409).json({ message: 'That name is reserved for a built-in category.' });
  const category = await Category.create({
    name: name.trim(),
    description: typeof description === 'string' ? description.trim() : ''
  });
  res.status(201).json(category);
}));

router.patch('/:id', allowRoles('admin'), asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ message: 'Category not found' });
  const { name, description, isActive } = req.body || {};
  if (category.isSystem) return res.status(400).json({ message: 'System categories cannot be edited.' });
  if (name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60)
      return res.status(400).json({ message: 'Category name must be between 2 and 60 characters.' });
    category.name = name.trim();
  }
  if (description !== undefined) {
    if (typeof description !== 'string' || description.length > 240)
      return res.status(400).json({ message: 'Description cannot exceed 240 characters.' });
    category.description = description.trim();
  }
  if (isActive !== undefined) {
    if (typeof isActive !== 'boolean') return res.status(400).json({ message: 'isActive must be a boolean.' });
    category.isActive = isActive;
  }
  await category.save();
  res.json(category);
}));

router.delete('/:id', allowRoles('admin'), asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ message: 'Category not found' });
  if (category.isSystem) return res.status(400).json({ message: 'System categories cannot be deleted.' });
  category.isActive = false;
  await category.save();
  res.json({ message: 'Category deactivated.' });
}));

export default router;
