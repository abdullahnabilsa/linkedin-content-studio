import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) return NextResponse.json({ success: false, data: null, message: 'Unauthorized' }, { status: 401 });

    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    if (profile?.role !== 'admin') return NextResponse.json({ success: false, data: null, message: 'Forbidden' }, { status: 403 });

    const adminClient = createAdminClient();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayISO = todayStart.toISOString();

    /* ── Total users ────────────────────────────── */
    const { count: totalUsers } = await adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true });

    /* ── Premium users ──────────────────────────── */
    const { count: premiumUsers } = await adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'premium');

    /* ── Active today ───────────────────────────── */
    const { count: activeToday } = await adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .gte('updated_at', todayISO);

    /* ── Total posts ────────────────────────────── */
    const { count: totalPosts } = await adminClient
      .from('post_library')
      .select('id', { count: 'exact', head: true });

    /* ── Total conversations ────────────────────── */
    const { count: totalConversations } = await adminClient
      .from('conversations')
      .select('id', { count: 'exact', head: true });

    /* ── Messages today ─────────────────────────── */
    const { count: messagesToday } = await adminClient
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', todayISO);

    /* ── Top personas ───────────────────────────── */
    const { data: topPersonas } = await adminClient
      .from('personas')
      .select('name, usage_count')
      .order('usage_count', { ascending: false })
      .limit(10);

    /* ── Recent users ───────────────────────────── */
    const { data: recentUsers } = await adminClient
      .from('profiles')
      .select('email, role, created_at')
      .order('created_at', { ascending: false })
      .limit(5);

    /* ── Recent notifications ───────────────────── */
    const { data: recentNotifications } = await adminClient
      .from('notifications')
      .select('id, title, priority, created_at')
      .order('created_at', { ascending: false })
      .limit(5);

    return NextResponse.json({
      success: true,
      data: {
        totalUsers: totalUsers ?? 0,
        premiumUsers: premiumUsers ?? 0,
        activeToday: activeToday ?? 0,
        totalPosts: totalPosts ?? 0,
        totalConversations: totalConversations ?? 0,
        messagesToday: messagesToday ?? 0,
        topPersonas: topPersonas ?? [],
        recentUsers: recentUsers ?? [],
        recentNotifications: recentNotifications ?? [],
      },
      message: 'Stats fetched',
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}