import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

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
    const { data, error } = await adminClient
      .from('global_models')
      .select('*')
      .order('sort_order', { ascending: true });

    if (error) return NextResponse.json({ success: false, data: null, message: 'Fetch failed' }, { status: 500 });

    return NextResponse.json({ success: true, data: data ?? [], message: 'Models fetched' });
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

    const { api_key_id, model_id, model_name, sort_order } = await request.json();
    if (!api_key_id || !model_id || !model_name) {
      return NextResponse.json({ success: false, data: null, message: 'api_key_id, model_id, model_name required' }, { status: 400 });
    }

    const adminClient = createAdminClient();
    const { data, error } = await adminClient
      .from('global_models')
      .insert({
        api_key_id,
        model_id: model_id.trim(),
        model_name: model_name.trim(),
        is_active: true,
        sort_order: sort_order ?? 0,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ success: false, data: null, message: 'Create failed', error: process.env.NODE_ENV === 'development' ? error.message : undefined }, { status: 500 });

    return NextResponse.json({ success: true, data, message: 'Model added' });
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
    const { id, model_name, model_id, is_active, sort_order } = body;
    if (!id) return NextResponse.json({ success: false, data: null, message: 'ID required' }, { status: 400 });

    const updateData: Record<string, unknown> = {};
    if (model_name !== undefined) updateData.model_name = model_name.trim();
    if (model_id !== undefined) updateData.model_id = model_id.trim();
    if (is_active !== undefined) updateData.is_active = is_active;
    if (sort_order !== undefined) updateData.sort_order = sort_order;

    const adminClient = createAdminClient();
    const { data, error } = await adminClient.from('global_models').update(updateData).eq('id', id).select().single();
    if (error) return NextResponse.json({ success: false, data: null, message: 'Update failed' }, { status: 500 });

    return NextResponse.json({ success: true, data, message: 'Model updated' });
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
    const { error } = await adminClient.from('global_models').delete().eq('id', id);
    if (error) return NextResponse.json({ success: false, data: null, message: 'Delete failed' }, { status: 500 });

    return NextResponse.json({ success: true, data: null, message: 'Model deleted' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ success: false, data: null, message: 'Internal server error', error: process.env.NODE_ENV === 'development' ? msg : undefined }, { status: 500 });
  }
}