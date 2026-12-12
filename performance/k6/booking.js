import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';

export const options = {
  scenarios: {
    booking_burst: {
      executor: 'ramping-arrival-rate',
      startRate: 2,
      timeUnit: '1s',
      preAllocatedVUs: 20,
      maxVUs: 100,
      stages: [
        { target: 10, duration: '1m' },
        { target: 25, duration: '2m' },
        { target: 0, duration: '30s' },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<1000'],
  },
};

const base = __ENV.BASE_URL || 'http://localhost:4000/api';
const eventId = __ENV.EVENT_ID;
const token = __ENV.ACCESS_TOKEN;

export default function () {
  if (!eventId || !token) throw new Error('Set EVENT_ID and ACCESS_TOKEN for a dedicated test event/user.');
  const key = `k6-${exec.vu.idInTest}-${exec.scenario.iterationInTest}-${Date.now()}`;
  const response = http.post(`${base}/events/${eventId}/book`, JSON.stringify({ tickets: 1 }), {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
  });
  check(response, {
    'booking request returns an expected business response': (r) => [201, 409].includes(r.status),
    'successful booking has confirmed status': (r) => r.status !== 201 || r.json('booking.status') === 'CONFIRMED',
  });
  sleep(0.2);
}
