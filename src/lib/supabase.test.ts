import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCloudPayload,
  mapSupabaseAuthError,
  parseCloudPayload,
} from './supabase';
import { createDemoData } from '../utils/seedData';

test('buildCloudPayload and parseCloudPayload round-trip app data and custom services', () => {
  const demo = createDemoData(new Date(2026, 5, 15, 12, 0, 0));
  const customServices = [
    { id: 'srv_spotify', name: 'Spotify', defaultPrice: 2000, color: '#1DB954', isDefault: false },
  ];

  const payload = buildCloudPayload(demo, customServices);
  const parsed = parseCloudPayload(payload);

  assert.ok(parsed);
  assert.equal(parsed.data.subscribers.length, demo.subscribers.length);
  assert.equal(parsed.data.masterAccounts.length, demo.masterAccounts.length);
  assert.equal(parsed.data.transactions.length, demo.transactions.length);
  assert.deepEqual(parsed.customServices, customServices);
});

test('parseCloudPayload rejects invalid remote payloads and filters bad custom services', () => {
  assert.equal(parseCloudPayload(null), null);
  assert.equal(parseCloudPayload({ foo: 'bar' }), null);

  const demo = createDemoData(new Date(2026, 5, 15, 12, 0, 0));
  const parsed = parseCloudPayload({
    ...demo,
    customServices: [
      { id: 'srv_ok', name: 'Disney+', defaultPrice: 2500, color: '#113CCF' },
      { invalid: true },
      null,
    ],
  });

  assert.ok(parsed);
  assert.equal(parsed.customServices?.length, 1);
  assert.equal(parsed.customServices?.[0].name, 'Disney+');
});

test('mapSupabaseAuthError returns clear French messages for common auth errors', () => {
  assert.equal(
    mapSupabaseAuthError({ message: 'Invalid login credentials' }),
    'Adresse e-mail ou mot de passe incorrect.'
  );
  assert.equal(
    mapSupabaseAuthError({ message: 'Email not confirmed' }),
    'Cette adresse e-mail n’a pas encore été confirmée.'
  );
  assert.equal(
    mapSupabaseAuthError({ message: 'Failed to fetch' }),
    'Impossible de joindre le serveur. Vérifiez votre connexion internet.'
  );
  assert.equal(
    mapSupabaseAuthError({ message: 'Too many requests' }),
    'Trop de tentatives. Veuillez patienter quelques instants avant de réessayer.'
  );
  assert.equal(
    mapSupabaseAuthError(new Error('Unexpected')),
    'Connexion impossible. Vérifiez vos identifiants et réessayez.'
  );
});
