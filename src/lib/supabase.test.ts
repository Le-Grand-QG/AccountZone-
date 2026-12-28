import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCloudPayload,
  canAutoUpsertToCloud,
  decideInitialCloudAction,
  isDefaultDemoData,
  mapSupabaseAuthError,
  parseCloudPayload,
} from './supabase';
import { createDemoData, createEmptyData } from '../utils/seedData';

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

test('isDefaultDemoData detects untouched demo dataset even if readAlertIds changed', () => {
  const demo = createDemoData(new Date(2026, 5, 15, 12, 0, 0));
  assert.equal(isDefaultDemoData(demo), true);
  assert.equal(
    isDefaultDemoData({ ...demo, readAlertIds: ['jour_j-sub_3-2026-06-15'] }),
    true
  );

  const modified = {
    ...demo,
    subscribers: [
      ...demo.subscribers,
      { ...demo.subscribers[0], id: 'sub_real_1', fullName: 'Client Réel' },
    ],
  };
  assert.equal(isDefaultDemoData(modified), false);
  assert.equal(isDefaultDemoData(createEmptyData()), false);
});

test('decideInitialCloudAction never pushes demo data or overwrites existing cloud rows', () => {
  const demo = createDemoData(new Date(2026, 5, 15, 12, 0, 0));
  const realData = {
    ...demo,
    subscribers: [{ ...demo.subscribers[0], id: 'sub_real_99' }],
  };

  assert.equal(
    decideInitialCloudAction({
      remoteStatus: 'found',
      hasStoredLocalData: false,
      localData: demo,
    }),
    'apply_remote'
  );
  assert.equal(
    decideInitialCloudAction({
      remoteStatus: 'invalid',
      hasStoredLocalData: true,
      localData: realData,
    }),
    'block_invalid_remote'
  );
  assert.equal(
    decideInitialCloudAction({
      remoteStatus: 'missing',
      hasStoredLocalData: false,
      localData: demo,
    }),
    'keep_local_no_push'
  );
  assert.equal(
    decideInitialCloudAction({
      remoteStatus: 'missing',
      hasStoredLocalData: true,
      localData: demo,
      customServicesCount: 0,
    }),
    'keep_local_no_push'
  );
  assert.equal(
    decideInitialCloudAction({
      remoteStatus: 'missing',
      hasStoredLocalData: true,
      localData: realData,
    }),
    'push_local'
  );
});

test('canAutoUpsertToCloud strictly requires session, matching userId, and isCloudHydrated = true', () => {
  assert.equal(
    canAutoUpsertToCloud({
      hasSession: true,
      sessionUserId: 'user-1',
      isCloudHydrated: false,
      hydratedUserId: 'user-1',
    }),
    false
  );
  assert.equal(
    canAutoUpsertToCloud({
      hasSession: true,
      sessionUserId: 'user-1',
      isCloudHydrated: true,
      hydratedUserId: 'user-2',
    }),
    false
  );
  assert.equal(
    canAutoUpsertToCloud({
      hasSession: false,
      sessionUserId: null,
      isCloudHydrated: true,
      hydratedUserId: null,
    }),
    false
  );
  assert.equal(
    canAutoUpsertToCloud({
      hasSession: true,
      sessionUserId: 'user-1',
      isCloudHydrated: true,
      hydratedUserId: 'user-1',
    }),
    true
  );
});
