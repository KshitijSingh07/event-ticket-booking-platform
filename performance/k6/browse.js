import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 20 },
    { duration: '3m', target: 50 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const base = __ENV.BASE_URL || 'http://localhost:4000/api';
export function setup() {
  const response = http.get(`${base}/events/search?q=`);
  check(response, { 'event search returns 200': (r) => r.status === 200 });
  const events = response.json('events') || [];
  return { eventId: events.length ? events[0].id : null };
}

export default function (data) {
  const list = http.get(`${base}/events`);
  check(list, { 'events returns 200': (r) => r.status === 200 });
  const search = http.get(`${base}/events/search?q=music&category=Concert`);
  check(search, { 'search returns 200': (r) => r.status === 200 });
  if (data.eventId) {
    const detail = http.get(`${base}/events/${data.eventId}`);
    check(detail, { 'event detail returns 200': (r) => r.status === 200 });
  }
  sleep(1);
}
