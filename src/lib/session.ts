export interface TelemetryData {
  latitude: number | null;
  longitude: number | null;
  timestamp: string | null;
}

export interface Session {
  id: string; // The starting timestamp of the session
  startTime: string;
  endTime: string | null;
  isActive: boolean;
  pings: TelemetryData[];
}

/**
 * Groups flat telemetry history chronologically into tracking sessions.
 * A new session starts when the gap between two consecutive pings exceeds the threshold.
 * 
 * @param history Flat array of TelemetryData points
 * @param isActiveOverall Whether the overall system is active
 * @param gapThresholdSeconds Number of seconds of inactivity before a new session is started
 */
export function groupHistoryIntoSessions(
  history: TelemetryData[],
  isActiveOverall: boolean,
  gapThresholdSeconds: number = 60
): Session[] {
  if (history.length === 0) return [];

  // Filter out records without valid timestamps
  const validPings = history.filter(p => p.timestamp);

  // Sort in chronological order (oldest first) to build sessions sequentially
  const sortedPings = [...validPings].sort(
    (a, b) => new Date(a.timestamp!).getTime() - new Date(b.timestamp!).getTime()
  );

  const sessions: Session[] = [];
  let currentSession: Session | null = null;

  for (const ping of sortedPings) {
    if (!ping.timestamp) continue;
    const pingTime = new Date(ping.timestamp).getTime();

    if (!currentSession) {
      // Start the very first session
      currentSession = {
        id: ping.timestamp,
        startTime: ping.timestamp,
        endTime: ping.timestamp,
        isActive: false, // Will determine at the end
        pings: [ping],
      };
    } else {
      const lastPingInSession = currentSession.pings[currentSession.pings.length - 1];
      const lastPingTime = new Date(lastPingInSession.timestamp!).getTime();
      const timeDiffSeconds = (pingTime - lastPingTime) / 1000;

      // If within threshold, continue the same session
      if (timeDiffSeconds <= gapThresholdSeconds) {
        currentSession.pings.push(ping);
        currentSession.endTime = ping.timestamp;
      } else {
        // Gap exceeded! Push completed session, start a new session
        sessions.push(currentSession);
        currentSession = {
          id: ping.timestamp,
          startTime: ping.timestamp,
          endTime: ping.timestamp,
          isActive: false,
          pings: [ping],
        };
      }
    }
  }

  // Push the final session
  if (currentSession) {
    sessions.push(currentSession);
  }

  // Sort sessions: Newest session first
  const reversedSessions = sessions.reverse();

  // Mark the newest session as active if the overall system says it is active
  if (reversedSessions.length > 0 && isActiveOverall) {
    reversedSessions[0].isActive = true;
  }

  return reversedSessions;
}
