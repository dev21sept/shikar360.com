import { Review, College } from '../models/index.js';

export const createReview = async (req, res) => {
  try {
    const { collegeId, courseName, rating, title, content } = req.body;
    if (!collegeId || !content) {
      return res.status(400).json({ success: false, message: 'College and review content are required' });
    }
    const college = await College.findByPk(collegeId);
    if (!college) {
      return res.status(404).json({ success: false, message: 'College not found' });
    }

    const review = await Review.create({
      collegeId,
      userId: req.user.id,
      studentName: req.user.fullName,
      universityName: college.name,
      courseName,
      rating: rating || 5,
      title,
      content,
      status: 'Approved'
    });

    // Keep the college's aggregate rating/reviewCount in sync
    const allApproved = await Review.findAll({ where: { collegeId, status: 'Approved' } });
    const avgRating = allApproved.reduce((sum, r) => sum + r.rating, 0) / allApproved.length;
    await college.update({ rating: Math.round(avgRating * 10) / 10, reviewCount: allApproved.length });

    return res.status(201).json({ success: true, review });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to submit review', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// Admin/moderator view: all reviews regardless of status, for the Review moderation queue.
export const getAllReviewsAdmin = async (req, res) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status) where.status = status;
    const reviews = await Review.findAll({
      where,
      include: [{ model: College, as: 'college', attributes: ['id', 'name', 'slug'] }],
      order: [['createdAt', 'DESC']]
    });
    return res.json({ success: true, count: reviews.length, reviews });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch reviews', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const updateReviewStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    const review = await Review.findByPk(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    await review.update({ status });

    // Keep the college's aggregate rating/reviewCount in sync with approved reviews only
    const college = await College.findByPk(review.collegeId);
    if (college) {
      const allApproved = await Review.findAll({ where: { collegeId: college.id, status: 'Approved' } });
      const avgRating = allApproved.length ? allApproved.reduce((sum, r) => sum + r.rating, 0) / allApproved.length : college.rating;
      await college.update({ rating: Math.round(avgRating * 10) / 10, reviewCount: allApproved.length });
    }

    return res.json({ success: true, review });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update review status', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

export const deleteReview = async (req, res) => {
  try {
    const { id } = req.params;
    const review = await Review.findByPk(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }
    await review.destroy();
    return res.json({ success: true, message: 'Review deleted successfully' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete review', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
