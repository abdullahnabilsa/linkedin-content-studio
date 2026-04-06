import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { encrypt } from '@/lib/encryption';

/* helper: verify admin */
async function verifyAdmin(supabase: ReturnType<typeof createServerClient>) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return null;
  return user;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const admin = await verifyAdmin(supabase);
    if (!admin) return NextResponse.json({ success: false, data: null, message: 'Forbidden' }, { status: 403 });

    const adminClient = createAdminClient();

    const { data: keys, error } = await adminClient
      .from('api_keys')
      .select('id, platform, label, is_active, is_global, last_used_at, created_at')
      .eq('is_global', true)
      .order('created_at', { ascending: false });

    if (error) return NextResponse.json({ success: false, data: null, message: 'Fetch failed' }, { status: 500 });

    /* Count models per key */
    const keyIds = (keys ?? []).map((k) => k.id);
    let modelCounts: Record<string, number> = {};
    if (keyIds.length > 0) {
      const { data: models } = await adminClient
        .from('global_models')
        .select('api_key_id')
        .in('api_key_id', keyIds);
      if (models) {
        for (const m of models) {
          modelCounts[m.api_key_id] = (modelCounts[m.api_key_id] ?? 0) + 1;
        }
      }
    }

    const result = (keys ?? []).map((k) => ({
      ...k,
      model_count: modelCounts[k.id] ?? 0,
    }));

    return NextResponse.json({ success: true, data: result, message: 'API keys fetched' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const admin = await verifyAdmin(supabase);
    if (!admin) return NextResponse.json({ success: false, data: null, message: 'Forbidden' }, { status: 403 });

    const { platform, key, label } = await request.json();
    if (!platform || !key || !label) {
      return NextResponse.json({ success: false, data: null, message: 'platform, key, and label are required' }, { status: 400 });
    }

    const encrypted_key = encrypt(key.trim());

    const adminClient = createAdminClient();
    const { data: created, error } = await adminClient
      .from('api_keys')
      .insert({
        user_id: null,
        platform,
        encrypted_key,
        label: label.trim(),
        is_global: true,
        is_active: true,
      })
      .select('id, platform, label, is_active, is_global, created_at')
      .single();

    if (error) return NextResponse.json({ success: false, data: null, message: 'Create failed', error: process.env.NODE_ENV === 'development' ? error.message : undefined }, { status: 500 });

    return NextResponse.json({ success: true, data: created, message: 'API key created' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const admin = await verifyAdmin(supabase);
    if (!admin) return NextResponse.json({ success: false, data: null, message: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const { id, label, key, is_active } = body;
    if (!id) return NextResponse.json({ success: false, data: null, message: 'ID required' }, { status: 400 });

    const adminClient = createAdminClient();
    const updateData: Record<string, unknown> = {};
    if (label !== undefined) updateData.label = label.trim();
    if (is_active !== undefined) updateData.is_active = is_active;
    if (key) updateData.encrypted_key = encrypt(key.trim());

    const { data: updated, error } = await adminClient
      .from('api_keys')
      .update(updateData)
      .eq('id', id)
      .eq('is_global', true)
      .select('id, platform, label, is_active, is_global, created_at')
      .single();

    if (error) return NextResponse.json({ success: false, data: null, message: 'Update failed' }, { status: 500 });

    return NextResponse.json({ success: true, data: updated, message: 'API key updated' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const admin = await verifyAdmin(supabase);
    if (!admin) return NextResponse.json({ success: false, data: null, message: 'Forbidden' }, { status: 403 });

    const { id } = await request.json();
    if (!id) return NextResponse.json({ success: false, data: null, message: 'ID required' }, { status: 400 });

    const adminClient = createAdminClient();

    /* Delete associated models first */
    await adminClient.from('global_models').delete().eq('api_key_id', id);

    const { error } = await adminClient.from('api_keys').delete().eq('id', id).eq('is_global', true);
    if (error) return NextResponse.json({ success: false, data: null, message: 'Delete failed' }, { status: 500 });

    return NextResponse.json({ success: true, data: null, message: 'API key deleted' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}