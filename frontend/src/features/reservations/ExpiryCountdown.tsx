import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import { Stack, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';

import { formatCountdown, formatTime } from '../../utils/format';

interface ExpiryCountdownProps {
  expiresAt: string;
  onExpire?: () => void;
}

/**
 * Shows when the hold lapses plus a live "m:ss left" timer.
 *
 * This runs on the browser clock, so it's a guide, not the source of truth -
 * the server decides expiry. When it hits zero we just tell the parent, which
 * refetches to get the real status.
 */
export function ExpiryCountdown({ expiresAt, onExpire }: ExpiryCountdownProps) {
  const deadline = new Date(expiresAt).getTime();
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, deadline - Date.now()));

  // Keep the latest callback without restarting the interval every render.
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    const update = () => {
      const left = Math.max(0, deadline - Date.now());
      setRemainingMs(left);
      return left;
    };

    // Already past the deadline (e.g. the page was opened late): report it once, no timer needed.
    if (update() === 0) {
      onExpireRef.current?.();
      return;
    }

    const timer = setInterval(() => {
      if (update() === 0) {
        clearInterval(timer);
        onExpireRef.current?.();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  const urgent = remainingMs > 0 && remainingMs <= 60_000;

  return (
    <Stack direction="row" spacing={1} alignItems="center" color={urgent ? 'error.main' : 'text.primary'}>
      <TimerOutlinedIcon aria-hidden />
      <Typography>
        Hold expires at <strong>{formatTime(expiresAt)}</strong>
        {' · '}
        <span role="timer" aria-live="off">
          {remainingMs > 0 ? `${formatCountdown(remainingMs)} left` : 'expired'}
        </span>
      </Typography>
    </Stack>
  );
}
