import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import fs from 'node:fs';

// Verification harness for Pawhaven Dirty Dozen security invariants.
export async function runSecurityTests() {
  const testEnv = await initializeTestEnvironment({
    projectId: 'pristine-exchange-p0z9n',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });

  const user1 = testEnv.authenticatedContext('user_1', { email: 'user1@gmail.com', email_verified: true });
  const spoofAdmin = testEnv.authenticatedContext('spoof', { email: 'jhonrouvickatienza@gmail.com', email_verified: false });
  const realAdmin = testEnv.authenticatedContext('admin_uid', { email: 'jhonrouvickatienza@gmail.com', email_verified: true });
  const guest = testEnv.unauthenticatedContext();

  // 1. Self-assigned admin role must fail
  await assertFails(user1.firestore().doc('users/user_1').set({ uid: 'user_1', displayName: 'User', email: 'user1@gmail.com', role: 'admin' }));

  // 2. Email spoofing without email_verified must fail
  await assertFails(spoofAdmin.firestore().doc('animals/a1').set({ name: 'Test', species: 'Dog', age: '1 yr', sex: 'Male', status: 'available' }));

  // 3. Tracking collection list scraping must fail
  await assertFails(guest.firestore().collection('tracking').get());
  await assertFails(user1.firestore().collection('tracking').get());

  // 4. Non-admin PII read must fail
  await assertFails(user1.firestore().collection('reports').get());

  // 5. Real verified admin can read reports
  await assertSucceeds(realAdmin.firestore().collection('reports').get());

  await testEnv.cleanup();
}
