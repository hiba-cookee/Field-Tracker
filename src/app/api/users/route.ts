import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Initialize a Supabase client with the Service Role Key for Admin operations
// WARNING: This client bypasses RLS. Never use it in the client-side frontend!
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

// GET: List all field executives
export async function GET() {
  try {
    const supabaseAdmin = getAdminClient();
    
    // Fetch users directly from our new public table instead of the slow auth API
    const { data: executives, error } = await supabaseAdmin
      .from('field_executives')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;

    return NextResponse.json({ success: true, users: executives });
  } catch (err: any) {
    console.error('Failed to list field executives:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Add a new user
export async function POST(request: Request) {
  try {
    const { email, password, name } = await request.json();

    if (!email || !password || !name) {
      return NextResponse.json({ error: 'Email, password, and name are required.' }, { status: 400 });
    }

    const supabaseAdmin = getAdminClient();

    // Create the user securely in the background without logging the admin out
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Auto-confirm email so they can log in immediately
      user_metadata: { name }
    });

    if (error) throw error;

    return NextResponse.json({ 
      success: true, 
      user: {
        id: data.user.id,
        email: data.user.email,
        name: data.user.user_metadata.name
      }
    });
  } catch (err: any) {
    console.error('Failed to create user:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE: Remove a user
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'User ID is required.' }, { status: 400 });
    }

    const supabaseAdmin = getAdminClient();

    const { error } = await supabaseAdmin.auth.admin.deleteUser(id);

    if (error) throw error;

    return NextResponse.json({ success: true, message: 'User deleted successfully.' });
  } catch (err: any) {
    console.error('Failed to delete user:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
