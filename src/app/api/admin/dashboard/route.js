import { NextResponse } from 'next/server';
import connectToDatabase from '../../../../lib/mongodb.js';
import QueryLog from '../../../../models/QueryLog.js';
import Disease from '../../../../models/Disease.js';

export async function GET() {
  try {
    await connectToDatabase();

    // Get all query logs sorted by timestamp (most recent first)
    const logs = await QueryLog.find({})
      .sort({ timestamp: -1 })
      .limit(100) // Limit to recent 100 logs
      .lean();

    // Calculate statistics
    const totalQueries = await QueryLog.countDocuments({});
    const successfulMatches = await QueryLog.countDocuments({ matchedDisease: { $ne: null } });
    
    // Get unique users count
    const uniqueUsers = await QueryLog.distinct('phoneNumber').then(users => 
      users.filter(phone => phone && phone.trim() !== '').length
    );

    // Get top queried diseases
    const topDiseasesAgg = await QueryLog.aggregate([
      { $match: { diseaseMatched: { $ne: null } } },
      { $group: { _id: '$diseaseMatched', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
      { $project: { name: '$_id', count: 1, _id: 0 } }
    ]);

    // Get language breakdown
    const languageBreakdownAgg = await QueryLog.aggregate([
      { $group: { _id: '$language', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $project: { language: '$_id', count: 1, _id: 0 } }
    ]);

    // Get recent activity (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const recentActivity = await QueryLog.aggregate([
      { $match: { timestamp: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } },
      { $project: { date: '$_id', count: 1, _id: 0 } }
    ]);

    const stats = {
      totalQueries,
      successfulMatches,
      uniqueUsers,
      topDiseases: topDiseasesAgg,
      languageBreakdown: languageBreakdownAgg,
      recentActivity
    };

    return NextResponse.json({
      logs,
      stats,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Admin dashboard API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch dashboard data', details: error.message },
      { status: 500 }
    );
  }
}