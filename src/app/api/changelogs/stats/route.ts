import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { changelogs } from '@/db/schema';

export async function GET(request: NextRequest) {
  try {
    // Fetch all changelogs for statistics calculation
    const allChangelogs = await db.select().from(changelogs);

    // Initialize counters
    const stats = {
      total: allChangelogs.length,
      byStatus: {
        pending: 0,
        approved: 0,
        rejected: 0,
        applied: 0
      },
      byEntityType: {
        application: 0,
        technology: 0,
        infrastructure: 0
      },
      byActionType: {
        document_parse: 0,
        manual_edit: 0,
        rollback: 0
      },
      confidence: {
        average: 0,
        highConfidence: 0,
        mediumConfidence: 0,
        lowConfidence: 0
      },
      recentActivity: {
        last24Hours: 0,
        last7Days: 0,
        last30Days: 0
      }
    };

    // Calculate time thresholds
    const now = new Date();
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Track confidence values for average calculation
    let confidenceSum = 0;
    let confidenceCount = 0;

    // Process each changelog
    for (const changelog of allChangelogs) {
      // Count by status
      if (changelog.status === 'pending') stats.byStatus.pending++;
      else if (changelog.status === 'approved') stats.byStatus.approved++;
      else if (changelog.status === 'rejected') stats.byStatus.rejected++;
      else if (changelog.status === 'applied') stats.byStatus.applied++;

      // Count by entity type
      if (changelog.entityType === 'application') stats.byEntityType.application++;
      else if (changelog.entityType === 'technology') stats.byEntityType.technology++;
      else if (changelog.entityType === 'infrastructure') stats.byEntityType.infrastructure++;

      // Count by action type
      if (changelog.actionType === 'document_parse') stats.byActionType.document_parse++;
      else if (changelog.actionType === 'manual_edit') stats.byActionType.manual_edit++;
      else if (changelog.actionType === 'rollback') stats.byActionType.rollback++;

      // Process confidence statistics
      if (changelog.confidence !== null && changelog.confidence !== undefined) {
        const confidence = parseFloat(changelog.confidence.toString());
        if (!isNaN(confidence)) {
          confidenceSum += confidence;
          confidenceCount++;

          if (confidence >= 0.8) stats.confidence.highConfidence++;
          else if (confidence >= 0.5) stats.confidence.mediumConfidence++;
          else stats.confidence.lowConfidence++;
        }
      }

      // Process recent activity
      if (changelog.createdAt) {
        const createdDate = new Date(changelog.createdAt);
        if (createdDate >= last24Hours) stats.recentActivity.last24Hours++;
        if (createdDate >= last7Days) stats.recentActivity.last7Days++;
        if (createdDate >= last30Days) stats.recentActivity.last30Days++;
      }
    }

    // Calculate average confidence
    stats.confidence.average = confidenceCount > 0 
      ? Math.round((confidenceSum / confidenceCount) * 100) / 100 
      : 0;

    return NextResponse.json(stats, { status: 200 });

  } catch (error) {
    console.error('GET stats error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
    }, { status: 500 });
  }
}