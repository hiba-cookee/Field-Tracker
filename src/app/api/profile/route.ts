import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const getAdminClient = () => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing Supabase URL or Service Role Key in environment variables.');
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('userId');

    if (!id) {
      return NextResponse.json({ error: 'User ID is required.' }, { status: 400 });
    }

    const supabaseAdmin = getAdminClient();
    
    const { data: profile, error } = await supabaseAdmin
      .from('field_executives')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;

    return NextResponse.json({ success: true, profile });
  } catch (err: any) {
    console.error('Failed to fetch profile:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
