import { test, expect, type Page } from '@playwright/test';
import { enterWorkbench } from './helpers';

async function setup(page: Page, landing = false) {
  await page.goto('/');
  await page.evaluate(`(async () => {
    const {default: React} = await import('/node_modules/.vite/deps/react.js');
    const {default:{createRoot}} = await import('/node_modules/.vite/deps/react-dom_client.js');
    const {AuthProvider} = await import('/src/features/auth/AuthProvider.tsx');
    const {default:App} = await import('/src/app/App.tsx');
    window.mockAuth = { calls: [], callback: null, failure: '', deferred: false, resolve: null };
    const mock = window.mockAuth;
    const invoke = async (method, payload) => {
      mock.calls.push({method,payload});
      if (mock.deferred) await new Promise(resolve => {mock.resolve = resolve});
      if (mock.failure === method) return {error: new Error('private error')};
      if (method === 'signInWithPassword') mock.callback('SIGNED_IN',{user:{id:'u'}});
      if (method === 'signOut') mock.callback('SIGNED_OUT',null);
      return {data:{session:null},error:null};
    };
    const client = {auth:{
      onAuthStateChange(callback){mock.callback=callback;return {data:{subscription:{unsubscribe(){}}}}},
      signUp:p=>invoke('signUp',p),
      resend:p=>invoke('resend',p),
      signInWithPassword:p=>invoke('signInWithPassword',p),
      resetPasswordForEmail:(email,options)=>invoke('resetPasswordForEmail',{email,options}),
      updateUser:p=>invoke('updateUser',p),
      signOut:()=>invoke('signOut',{})
    }};
    const node=document.createElement('div'); document.body.replaceChildren(node);
    createRoot(node).render(React.createElement(AuthProvider,{client},React.createElement(App)));
  })()`);
  if (landing) {
    await expect.poll(() => page.evaluate('typeof window.mockAuth?.callback')).toBe('function');
    return;
  }
  await enterWorkbench(page);
  await expect(page.getByRole('button', { name: 'Account' })).toBeVisible();
  await page.evaluate(`window.mockAuth.callback('INITIAL_SESSION',null)`);
  await page.getByRole('button', { name: 'Account' }).click();
}
async function calls(page: Page) {
  return page.evaluate(`window.mockAuth.calls`) as Promise<
    { method: string }[]
  >;
}
test('signup validation, pending confirmation, cooldown and failures', async ({
  page,
}) => {
  await setup(page);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill('bad');
  await page.getByLabel('Password', { exact: true }).fill('123');
  await page.getByLabel('Confirm password').fill('123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await page.getByLabel('Email').fill('person@example.com');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(
    page.getByText('Password must be at least 8 characters.'),
  ).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('abcdefgh');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Passwords do not match.')).toBeVisible();
  expect(await calls(page)).toHaveLength(0);
  await page.getByLabel('Confirm password').fill('abcdefgh');
  await page.evaluate(`window.mockAuth.failure='signUp'`);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(
    page.getByText('Unable to complete the request. Please try again.'),
  ).toBeVisible();
  await page.evaluate(
    `window.mockAuth.failure=''; window.mockAuth.deferred=true`,
  );
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(
    page.getByRole('button', { name: 'Please wait...' }),
  ).toBeDisabled();
  await page.evaluate(
    `window.mockAuth.resolve(); window.mockAuth.deferred=false`,
  );
  await expect(page.getByText(/Check person@example.com/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Resend in/ })).toBeDisabled();
  expect((await calls(page)).filter((x) => x.method === 'signUp')).toHaveLength(
    2,
  );
});
test('login failure, success and logout failure retain guest workflow', async ({
  page,
}) => {
  await setup(page);
  await page
    .getByRole('button', { name: 'Continue with email / Sign in' })
    .click();
  await page.getByLabel('Email').fill('person@example.com');
  await page.getByLabel('Password').fill('abcdefgh');
  await page.evaluate(`window.mockAuth.failure='signInWithPassword'`);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByText('Unable to complete the request. Please try again.'),
  ).toBeVisible();
  await page.evaluate(`window.mockAuth.failure=''`);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Signed in', { exact: true })).toBeVisible();
  await page.evaluate(`window.mockAuth.failure='signOut'`);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(
    page.getByText('Unable to complete the request. Please try again.'),
  ).toBeVisible();
  await page.evaluate(`window.mockAuth.failure=''`);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByText('Guest mode is available.')).toBeVisible();
});
test('recovery request and verified recovery session password update', async ({
  page,
}) => {
  await setup(page);
  await page
    .getByRole('button', { name: 'Continue with email / Sign in' })
    .click();
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email').fill('person@example.com');
  await page.getByRole('button', { name: 'Send recovery email' }).click();
  await expect(page.getByText(/If an account exists/)).toBeVisible();
  await page.evaluate(
    `window.mockAuth.callback('PASSWORD_RECOVERY',{user:{id:'u'}})`,
  );
  await expect(
    page.getByRole('heading', { name: 'Set new password' }),
  ).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('newpassword');
  await page.getByLabel('Confirm password').fill('different');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Passwords do not match.')).toBeVisible();
  await page.getByLabel('Confirm password').fill('newpassword');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Password updated.')).toBeVisible();
  expect((await calls(page)).map((x) => x.method)).toEqual([
    'resetPasswordForEmail',
    'updateUser',
  ]);
});

test('resend cooldown and failure, recovery errors, and expired sessions', async ({
  page,
}) => {
  await page.clock.install();
  await setup(page);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill('person@example.com');
  await page.getByLabel('Password', { exact: true }).fill('abcdefgh');
  await page.getByLabel('Confirm password').fill('abcdefgh');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(/Check person@example.com/)).toBeVisible();
  await page.clock.fastForward(61000);
  await page.evaluate(`window.mockAuth.failure='resend'`);
  await page.getByRole('button', { name: 'Resend confirmation' }).click();
  await expect(
    page.getByText('Unable to complete the request. Please try again.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /Resend in/ })).toBeDisabled();
  await page.clock.fastForward(61000);
  await page.evaluate(`window.mockAuth.failure=''`);
  await page.getByRole('button', { name: 'Resend confirmation' }).click();
  await expect(
    page.getByText('If confirmation is needed, an email will be sent.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Back to sign in' }).click();
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email').fill('bad');
  await page.getByRole('button', { name: 'Send recovery email' }).click();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await page.getByLabel('Email').fill('person@example.com');
  await page.evaluate(`window.mockAuth.failure='resetPasswordForEmail'`);
  await page.getByRole('button', { name: 'Send recovery email' }).click();
  await expect(
    page.getByText('Unable to complete the request. Please try again.'),
  ).toBeVisible();
  await page.evaluate(
    `window.mockAuth.callback('PASSWORD_RECOVERY',{user:{id:'u'}})`,
  );
  await page.getByLabel('Password', { exact: true }).fill('newpassword');
  await page.getByLabel('Confirm password').fill('newpassword');
  await page.evaluate(`window.mockAuth.callback('SIGNED_OUT',null)`);
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(
    page.getByText(
      'The recovery session is invalid or expired. Request a new recovery email.',
    ),
  ).toBeVisible();
  expect(
    (await calls(page)).filter((call) => call.method === 'updateUser'),
  ).toHaveLength(0);
});
test('invalid recovery callback shows a recoverable message', async ({
  page,
}) => {
  await page.goto('/#error=access_denied&error_code=otp_expired');
  await expect(page.getByRole('dialog')).toContainText('invalid or expired');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(
    page.getByRole('heading', { name: 'Understand your predictions.' }),
  ).toBeVisible();
});

test('real SDK authentication requests exclude imported data', async ({
  page,
}) => {
  await page.route('https://audit.invalid/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ user: { id: 'test-id' }, session: null }),
    });
  });
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('https://audit.invalid/'))
      requests.push(request.postData() ?? '');
  });
  await page.goto('/');
  await page.evaluate(`(async () => {
    const {default:React}=await import('/node_modules/.vite/deps/react.js');
    const {default:{createRoot}}=await import('/node_modules/.vite/deps/react-dom_client.js');
    const {AuthProvider}=await import('/src/features/auth/AuthProvider.tsx');
    const {createAuthClient}=await import('/src/features/auth/client.ts');
    const {default:App}=await import('/src/app/App.tsx');
    const root=document.createElement('div');document.body.replaceChildren(root);
    createRoot(root).render(React.createElement(AuthProvider,{client:createAuthClient('https://audit.invalid','sb_publishable_test')},React.createElement(App)));
  })()`);
  await enterWorkbench(page);
  await expect(page.getByRole('button', { name: 'Account' })).toBeVisible();
  await page
    .getByLabel('Choose CSV file')
    .setInputFiles({
      name: 'private-file.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('id,true_label,score\nprivate-marker-xyz,1,0.934567'),
    });
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill('person@example.com');
  await page.getByLabel('Password', { exact: true }).fill('abcdefgh');
  await page.getByLabel('Confirm password').fill('abcdefgh');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(/Check person@example.com/)).toBeVisible();
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.join(' ')).not.toContain('private-marker-xyz');
  expect(requests.join(' ')).not.toContain('private-file.csv');
  expect(requests.join(' ')).not.toContain('0.934567');
});

test('restored session enters comparison directly', async ({ page }) => {
  await setup(page, true);
  await page.evaluate("window.mockAuth.callback('INITIAL_SESSION',{user:{id:'restored'}})");
  await page.getByRole('button', {name:'Compare two models'}).click();
  await expect(page.getByRole('region', {name:'Model A import'})).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('onboarding email sign-in continues the requested comparison', async ({ page }) => {
  await setup(page, true);
  await page.evaluate("window.mockAuth.callback('INITIAL_SESSION',null)");
  await page.getByRole('button', {name:'Compare two models'}).click();
  await page.getByRole('button', {name:'Sign in',exact:true}).click();
  const account = page.getByRole('dialog', {name:'Account'});
  await expect(account.getByRole('button', {name:'Continue with Google'})).toBeVisible();
  await account.getByLabel('Email').fill('person@example.com');
  await account.getByLabel('Password',{exact:true}).fill('synthetic-pass');
  await account.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('region', {name:'Model B import'})).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
