import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// We use the Service Role Key here so the server has the authority to forcefully kill the session
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('Missing Supabase environment variables');
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

export async function POST(request: Request) {
  try {
    // Flutter must send the token in the headers: Authorization: Bearer <token>
    const authHeader = request.headers.get('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
       return NextResponse.json({ error: 'Missing or invalid Authorization header.' }, { status: 401 });
    }
    
    const token = authHeader.split(' ')[1];

    // Admin API allows us to forcefully terminate a JWT session globally
    const { error } = await supabaseAdmin.auth.admin.signOut(token);

    if (error) throw error;

    return NextResponse.json({ success: true, message: "Session terminated successfully" });
  } catch (err: any) {
    console.error('Logout Proxy Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
