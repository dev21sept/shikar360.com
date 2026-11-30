import { Op } from 'sequelize';
import { Board } from '../models/index.js';

export const getBoards = async (req, res) => {
  try {
    const { search, className, status, isFeatured } = req.query;
    const where = {};
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { shortName: { [Op.like]: `%${search}%` } }
      ];
    }
    if (className) where.className = className;
    if (status) where.status = status;
    if (isFeatured !== undefined) where.isFeatured = isFeatured === 'true';

    const boards = await Board.findAll({ where, order: [['name', 'ASC']] });
    return res.json({ success: true, count: boards.length, boards });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch boards', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const getBoardBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const board = await Board.findOne({ where: { slug } });
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }
    return res.json({ success: true, board });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch board', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const createBoard = async (req, res) => {
  try {
    const data = req.body;
    if (!data.slug) {
      data.slug = String(data.name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }
    const board = await Board.create(data);
    return res.status(201).json({ success: true, board });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create board', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const updateBoard = async (req, res) => {
  try {
    const { id } = req.params;
    const board = await Board.findByPk(id);
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }
    await board.update(req.body);
    return res.json({ success: true, board });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update board', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const deleteBoard = async (req, res) => {
  try {
    const { id } = req.params;
    const board = await Board.findByPk(id);
    if (!board) {
      return res.status(404).json({ success: false, message: 'Board not found' });
    }
    await board.destroy();
    return res.json({ success: true, message: 'Board deleted successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete board', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
