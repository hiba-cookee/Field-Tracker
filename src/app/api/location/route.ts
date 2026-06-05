import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('locations')
      .select('latitude, longitude, created_at')
      .order('created_at', { ascending: true }); // chronological order

    if (error) throw error;

    const formatted = (data || []).map((item: any) => ({
      latitude: item.latitude,
      longitude: item.longitude,
      timestamp: item.created_at
    }));

    return NextResponse.json(formatted);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { latitude, longitude } = body;

    // Validate coordinates
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return NextResponse.json(
        {
          error: 'Invalid coordinates. latitude and longitude must be numbers.'
        },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('locations')
      .insert([{ latitude, longitude }])
      .select('latitude, longitude, created_at')
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      latitude: data.latitude,
      longitude: data.longitude,
      timestamp: data.created_at
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to update location store' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    // Delete all tracking coordinates in the table
    const { error } = await supabase
      .from('locations')
      .delete()
      .neq('id', 0); // Deletes all rows

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Location store cleared'
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to clear location store' },
      { status: 500 }
    );
  }
}
