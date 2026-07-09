import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// We use the Anon key here because we are simulating exactly what a public client does
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase environment variables');
}

// Disable session persistence since the Next.js server isn't the one "logging in"
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    // We return the raw access_token and refresh_token to the Flutter app
    // Flutter MUST save these securely (e.g. using flutter_secure_storage)
    return NextResponse.json({
      success: true,
      session: data.session,
      user: data.user
    });
  } catch (err: any) {
    console.error('Login Proxy Error:', err);
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
}
