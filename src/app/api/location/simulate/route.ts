import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const coordinates = [
  { latitude: 10.97550, longitude: 76.23050 }, // Perinthalmanna
  { latitude: 10.97510, longitude: 76.22820 },
  { latitude: 10.97460, longitude: 76.22590 },
  { latitude: 10.97410, longitude: 76.22360 },
  { latitude: 10.97360, longitude: 76.22130 },
  { latitude: 10.97310, longitude: 76.21900 },
  { latitude: 10.97260, longitude: 76.21670 },
  { latitude: 10.97210, longitude: 76.21440 },
  { latitude: 10.97150, longitude: 76.21210 },
  { latitude: 10.97090, longitude: 76.20980 }  // Angadipuram
];

// Helper to keep simulation state persistent in global scope during Next.js dev hot-reloads
interface GlobalSim {
  interval: NodeJS.Timeout | null;
  currentIndex: number;
  isRunning: boolean;
}

const globalSim = (global as any) as { simState?: GlobalSim };
if (!globalSim.simState) {
  globalSim.simState = {
    interval: null,
    currentIndex: 0,
    isRunning: false
  };
}

const state = globalSim.simState;

async function runStep() {
  if (!state.isRunning) return;

  if (state.currentIndex >= coordinates.length) {
    // Finished the route, stop the simulation
    stopSimulation();
    return;
  }

  const coord = coordinates[state.currentIndex];
  try {
    await supabase.from('locations').insert([coord]);
    state.currentIndex++;
  } catch (err) {
    console.error('Simulation step insertion error:', err);
  }
}

function stopSimulation() {
  if (state.interval) {
    clearInterval(state.interval);
    state.interval = null;
  }
  state.isRunning = false;
  state.currentIndex = 0;
}

async function startSimulation() {
  // Clear any active interval
  stopSimulation();

  // Reset database before seeding
  try {
    await supabase.from('locations').delete().neq('id', 0);
  } catch (err) {
    console.error('Failed to clear locations database during simulation start:', err);
  }

  state.isRunning = true;
  state.currentIndex = 0;

  // Insert first coordinate immediately
  await runStep();

  // Run subsequent coordinates every 10 seconds
  state.interval = setInterval(() => {
    runStep();
  }, 10000); // 10 seconds interval
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    if (action === 'start') {
      await startSimulation();
      return NextResponse.json({
        success: true,
        message: 'Simulation started. The tracker will move from Perinthalmanna to Angadipuram, posting new coordinates every 10 seconds.',
        state: {
          isRunning: state.isRunning,
          currentIndex: state.currentIndex,
          totalCoordinates: coordinates.length
        }
      });
    } else if (action === 'stop') {
      stopSimulation();
      return NextResponse.json({
        success: true,
        message: 'Simulation stopped and reset.',
        state: {
          isRunning: state.isRunning,
          currentIndex: state.currentIndex
        }
      });
    } else {
      return NextResponse.json(
        { error: 'Invalid action. Provide ?action=start or ?action=stop parameter.' },
        { status: 400 }
      );
    }
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Simulation control error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    message: 'Simulation status and control endpoint. Use POST ?action=start to begin or POST ?action=stop to halt.',
    state: {
      isRunning: state.isRunning,
      currentIndex: state.currentIndex,
      totalCoordinates: coordinates.length,
      nextCoordinate: state.isRunning && state.currentIndex < coordinates.length ? coordinates[state.currentIndex] : null
    }
  });
}
