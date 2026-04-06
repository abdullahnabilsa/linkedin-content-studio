import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

/**
 * GET /api/admin/users
 * List all users with pagination, search, and filters.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const { data: { user }, error: authErr } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ success: false, data: null, message: 'Unauthorized' }, { status: 401 });
    }

    const { data: myProfile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
    if (myProfile?.role !== 'admin') {
      return NextResponse.json({ success: false, data: null, message: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') ?? '1', 10);
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '20', 10), 100);
    const role = searchParams.get('role') ?? 'all';
    const status = searchParams.get('status') ?? 'all';
    const search = searchParams.get('search') ?? '';
    const sortBy = searchParams.get('sortBy') ?? 'created_at';
    const sortDir = (searchParams.get('sortDir') ?? 'desc') as 'asc' | 'desc';

    const adminClient = createAdminClient();
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = adminClient.from('profiles').select('*', { count: 'exact' });

    if (role !== 'all') query = query.eq('role', role);
    if (status === 'banned') query = query.eq('is_banned', true);
    else if (status === 'active') query = query.eq('is_banned', false);
    if (search) query = query.or(`email.ilike.%${search}%,display_name.ilike.%${search}%`);

    const validSorts = ['created_at', 'updated_at'];
    const effectiveSort = validSorts.includes(sortBy) ? sortBy : 'created_at';
    query = query.order(effectiveSort, { ascending: sortDir === 'asc' }).range(from, to);

    const { data: profiles, count, error: qErr } = await query;
    if (qErr) {
      return NextResponse.json({ success: false, data: null, message: 'Failed to fetch users' }, { status: 500 });
    }

    /* Gather conversation + message counts per user */
    const userIds = (profiles ?? []).map((p) => p.id);
    let convCounts: Record<string, number> = {};
    let msgCounts: Record<string, number> = {};

    if (userIds.length > 0) {
      const { data: convRows } = await adminClient
        .from('conversations')
        .select('user_id')
        .in('user_id', userIds);
      if (convRows) {
        for (const r of convRows) {
          convCounts[r.user_id] = (convCounts[r.user_id] ?? 0) + 1;
        }
      }

      const { data: msgRows } = await adminClient
        .rpc('count_messages_per_user', { user_ids: userIds })
        .select('*');

      /* Fallback: count via conversations if RPC doesn't exist */
      if (!msgRows) {
        /* simple count from usage_stats */
        const { data: statsRows } = await adminClient
          .from('usage_stats')
          .select('user_id, messages_sent')
          .in('user_id', userIds);
        if (statsRows) {
          for (const r of statsRows) {
            msgCounts[r.user_id] = (msgCounts[r.user_id] ?? 0) + (r.messages_sent ?? 0);
          }
        }
      } else {
        for (const r of msgRows) {
          msgCounts[r.user_id] = r.count ?? 0;
        }
      }
    }

    const users = (profiles ?? []).map((p) => ({
      ...p,
      conversation_count: convCounts[p.id] ?? 0,
      message_count: msgCounts[p.id] ?? 0,
    }));

    return NextResponse.json({
      success: true,
      data: { users, total: count ?? 0 },
      message: 'Users fetched',
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/users
 * Update a user's role, ban status, or premium expiration.
 */
export async function PATCH(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ success: false, data: null, message: 'Unauthorized' }, { status: 401 });

    const { data: myProfile } = await supabase.from('profiles').select('role, is_super_admin').eq('id', user.id).single();
    if (myProfile?.role !== 'admin') return NextResponse.json({ success: false, data: null, message: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const { id, role, is_banned, premium_expires_at, display_name } = body;
    if (!id) return NextResponse.json({ success: false, data: null, message: 'User ID required' }, { status: 400 });

    const adminClient = createAdminClient();

    /* Check target user */
    const { data: target } = await adminClient.from('profiles').select('*').eq('id', id).single();
    if (!target) return NextResponse.json({ success: false, data: null, message: 'User not found' }, { status: 404 });

    /* Protect super admin */
    if (target.is_super_admin) {
      return NextResponse.json({ success: false, data: null, message: 'Cannot modify super admin' }, { status: 403 });
    }

    /* Only super admin can grant/revoke admin */
    if (role === 'admin' && !myProfile.is_super_admin) {
      return NextResponse.json({ success: false, data: null, message: 'Only super admin can grant admin role' }, { status: 403 });
    }
    if (target.role === 'admin' && role && role !== 'admin' && !myProfile.is_super_admin) {
      return NextResponse.json({ success: false, data: null, message: 'Only super admin can revoke admin role' }, { status: 403 });
    }

    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (role !== undefined) updateData.role = role;
    if (is_banned !== undefined) updateData.is_banned = is_banned;
    if (premium_expires_at !== undefined) updateData.premium_expires_at = premium_expires_at;
    if (display_name !== undefined) updateData.display_name = display_name;

    const { data: updated, error: updErr } = await adminClient.from('profiles').update(updateData).eq('id', id).select().single();
    if (updErr) return NextResponse.json({ success: false, data: null, message: 'Update failed' }, { status: 500 });

    /* Create notification for role changes */
    if (role && role !== target.role) {
      await adminClient.from('notifications').insert({
        type: role === 'premium' ? 'premium_upgraded' : 'role_changed',
        title: `User role changed to ${role}`,
        message: `${target.email} was changed from ${target.role} to ${role}`,
        priority: 'normal',
        related_user_id: id,
        metadata: { old_role: target.role, new_role: role },
      });
    }

    if (is_banned === true) {
      await adminClient.from('notifications').insert({
        type: 'user_banned',
        title: 'User banned',
        message: `${target.email} has been banned`,
        priority: 'urgent',
        related_user_id: id,
      });
    }

    return NextResponse.json({ success: true, data: updated, message: 'User updated' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/users
 * Delete a user and all their associated data.
 */
export async function DELETE(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ success: false, data: null, message: 'Unauthorized' }, { status: 401 });

    const { data: myProfile } = await supabase.from('profiles').select('role, is_super_admin').eq('id', user.id).single();
    if (myProfile?.role !== 'admin') return NextResponse.json({ success: false, data: null, message: 'Forbidden' }, { status: 403 });

    const { id } = await request.json();
    if (!id) return NextResponse.json({ success: false, data: null, message: 'User ID required' }, { status: 400 });

    const adminClient = createAdminClient();

    const { data: target } = await adminClient.from('profiles').select('is_super_admin, email').eq('id', id).single();
    if (!target) return NextResponse.json({ success: false, data: null, message: 'User not found' }, { status: 404 });
    if (target.is_super_admin) return NextResponse.json({ success: false, data: null, message: 'Cannot delete super admin' }, { status: 403 });

    /* Delete profile (cascades to conversations, messages, personas, etc.) */
    const { error: delErr } = await adminClient.from('profiles').delete().eq('id', id);
    if (delErr) return NextResponse.json({ success: false, data: null, message: 'Delete failed' }, { status: 500 });

    /* Also delete auth user */
    await adminClient.auth.admin.deleteUser(id);

    /* Notification */
    await adminClient.from('notifications').insert({
      type: 'user_deleted',
      title: 'User deleted',
      message: `${target.email} was permanently deleted`,
      priority: 'urgent',
    });

    return NextResponse.json({ success: true, data: null, message: 'User deleted' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}