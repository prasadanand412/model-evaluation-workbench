import { test, expect } from '@playwright/test';
import { enterWorkbench } from './helpers';

test('Google button uses safe redirect, prevents duplicates and reports errors', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(`(async () => {
    const {default:React}=await import('/node_modules/.vite/deps/react.js');
    const {default:{createRoot}}=await import('/node_modules/.vite/deps/react-dom_client.js');
    const {AuthProvider}=await import('/src/features/auth/AuthProvider.tsx');
    const {default:App}=await import('/src/app/App.tsx');
    window.googleMock={calls:[], callback:null, resolve:null, fail:false};
    const m=window.googleMock;
    const client={auth:{
      onAuthStateChange(cb){m.callback=cb;return {data:{subscription:{unsubscribe(){}}}}},
      async signInWithOAuth(value){m.calls.push(value);await new Promise(r=>m.resolve=r);return m.fail?{error:new Error('private')}:{data:{url:'https://example.invalid'},error:null};}
    }};
    const root=document.createElement('div');document.body.replaceChildren(root);
    createRoot(root).render(React.createElement(AuthProvider,{client},React.createElement(App)));
  })()`);
  await enterWorkbench(page);
  await expect(page.getByRole('button', { name: 'Account' })).toBeVisible();
  await page.evaluate(`window.googleMock.callback('INITIAL_SESSION',null)`);
  await page.getByLabel('Choose CSV file').setInputFiles({
    name: 'private.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('id,true_label,score\nprivate-id,1,0.987654'),
  });
  await page.getByRole('button', { name: 'Validate and evaluate' }).click();
  await page.getByLabel('Classification threshold').fill('0.7');
  await page.getByRole('button', { name: 'Account' }).click();
  const google = page.getByRole('button', { name: 'Continue with Google' });
  await expect(google).toBeVisible();
  await google.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Connecting to Google...' }),
  ).toBeDisabled();
  const calls = (await page.evaluate(`window.googleMock.calls`)) as {
    provider: string;
    options: { redirectTo: string };
  }[];
  expect(calls).toEqual([
    {
      provider: 'google',
      options: { redirectTo: new URL('/', page.url()).href },
    },
  ]);
  expect(JSON.stringify(calls)).not.toContain('private-id');
  expect(JSON.stringify(calls)).not.toContain('private.csv');
  expect(JSON.stringify(calls)).not.toContain('0.987654');
  await page.evaluate(
    `window.googleMock.fail=true;window.googleMock.resolve()`,
  );
  await expect(
    page.getByText('Unable to complete the request. Please try again.'),
  ).toBeVisible();
  await expect(google).toBeEnabled();
  await page.evaluate(
    `window.googleMock.callback('SIGNED_IN',{user:{id:'u'}})`,
  );
  await expect(page.getByText('Signed in', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByLabel('Classification threshold')).toHaveValue('0.7');
  await expect(page.getByText('private-id', { exact: true })).toBeVisible();
});
test('cancelled callback is sanitized and guest can continue', async ({
  page,
}) => {
  await page.goto('/?error=access_denied&error_description=private');
  await expect(page.getByRole('dialog')).toContainText(
    'authentication link is invalid or expired',
  );
  expect(new URL(page.url()).search).toBe('');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(
    page.getByRole('heading', { name: 'Understand your predictions.' }),
  ).toBeVisible();
});
test('SDK exchanges a PKCE callback once and removes the code', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route(
    'https://audit.invalid/auth/v1/token?grant_type=pkce',
    async (route) => {
      requests.push(route.request().postData() ?? '');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'header.payload.signature',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'synthetic-refresh',
          user: {
            id: 'user-id',
            aud: 'authenticated',
            app_metadata: {},
            user_metadata: {},
            created_at: '2026-01-01T00:00:00Z',
          },
        }),
      });
    },
  );
  await page.goto('/');
  const result = (await page.evaluate(`(async()=>{
    const {createAuthClient}=await import('/src/features/auth/client.ts');
    localStorage.setItem('sb-audit-auth-token-code-verifier',JSON.stringify('test-verifier'));
    history.replaceState(null,'','/?code=synthetic-code');
    const client=createAuthClient('https://audit.invalid','sb_publishable_test');
    const result=await new Promise(resolve=>{
      const timer=setTimeout(()=>resolve({timedOut:true}),5000);
      client.auth.onAuthStateChange((event,session)=>{
        if(event==='SIGNED_IN' && session){clearTimeout(timer);resolve({event,user:session.user.id,search:location.search});}
      });
    });
    await client.auth.dispose();
    return result;
  })()`)) as { event: string; user: string; search: string };
  expect(result).toEqual({ event: 'SIGNED_IN', user: 'user-id', search: '' });
  expect(requests).toHaveLength(1);
  expect(JSON.parse(requests[0])).toEqual({
    auth_code: 'synthetic-code',
    code_verifier: 'test-verifier',
  });
});

test('SDK builds Google PKCE authorization URL without evaluation data', async ({
  page,
}) => {
  await page.goto('/');
  const result = (await page.evaluate(`(async () => {
    const {createAuthClient}=await import('/src/features/auth/client.ts');
    const client=createAuthClient('https://audit.invalid','sb_publishable_test');
    const {data,error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/',skipBrowserRedirect:true}});
    const verifier=localStorage.getItem('sb-audit-auth-token-code-verifier');
    await client.auth.dispose();
    return {url:data.url,error:!!error,verifier:!!verifier};
  })()`)) as { url: string; error: boolean; verifier: boolean };
  expect(result.error).toBe(false);
  expect(result.verifier).toBe(true);
  const url = new URL(result.url);
  expect(url.origin).toBe('https://audit.invalid');
  expect(url.searchParams.get('provider')).toBe('google');
  expect(url.searchParams.get('redirect_to')).toBe(
    new URL('/', page.url()).href,
  );
  expect(url.searchParams.get('code_challenge')).toBeTruthy();
  expect(url.searchParams.get('code_challenge_method')).toBe('s256');
});

test('old implicit email links are cleared and require a fresh link', async ({
  page,
}) => {
  await page.goto(
    '/#access_token=old-token&refresh_token=old-refresh&type=recovery',
  );
  await expect(page.getByRole('dialog')).toContainText(
    'authentication link is invalid or expired',
  );
  expect(new URL(page.url()).hash).toBe('');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(
    page.getByRole('heading', { name: 'Understand your predictions.' }),
  ).toBeVisible();
});
test('failed authorization code is removed and offers retry', async ({
  page,
}) => {
  await page.goto('/?code=bad-code');
  await expect(page.getByRole('dialog')).toContainText(
    'authentication link is invalid or expired',
  );
  expect(new URL(page.url()).search).toBe('');
});

test('email signup and recovery create PKCE challenges and recovery callback', async ({
  page,
}) => {
  const requests: { url: string; body: string }[] = [];
  await page.route('https://audit.invalid/auth/v1/**', async (route) => {
    const request = route.request();
    requests.push({ url: request.url(), body: request.postData() ?? '' });
    const token = request.url().includes('grant_type=pkce');
    const body = token
      ? {
          access_token: 'header.payload.signature',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'synthetic-refresh',
          user: {
            id: 'user-id',
            aud: 'authenticated',
            app_metadata: {},
            user_metadata: {},
            created_at: '2026-01-01T00:00:00Z',
          },
        }
      : {};
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  await page.goto('/');
  const result = (await page.evaluate(`(async()=>{
    const {createAuthClient}=await import('/src/features/auth/client.ts');
    let client=createAuthClient('https://audit.invalid','sb_publishable_test');
    await client.auth.signUp({email:'person@example.com',password:'abcdefgh',options:{emailRedirectTo:location.origin+'/'}});
    await client.auth.resetPasswordForEmail('person@example.com',{redirectTo:location.origin+'/'});
    const verifier=JSON.parse(localStorage.getItem('sb-audit-auth-token-code-verifier'));
    await client.auth.dispose();
    history.replaceState(null,'','/?code=recovery-code');
    client=createAuthClient('https://audit.invalid','sb_publishable_test');
    const recovery=await new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(false),5000);
      client.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY' && session){clearTimeout(timer);resolve(true)}});
    });
    await client.auth.dispose();
    return {recovery,hasRecoveryVerifier:verifier.endsWith('/recovery'),search:location.search};
  })()`)) as {
    recovery: boolean;
    hasRecoveryVerifier: boolean;
    search: string;
  };
  expect(result).toEqual({
    recovery: true,
    hasRecoveryVerifier: true,
    search: '',
  });
  const signup = requests.find((request) => request.url.includes('/signup'));
  const recovery = requests.find((request) => request.url.includes('/recover'));
  expect(JSON.parse(signup!.body).code_challenge).toBeTruthy();
  expect(JSON.parse(recovery!.body).code_challenge).toBeTruthy();
  expect(
    requests.filter((request) => request.url.includes('grant_type=pkce')),
  ).toHaveLength(1);
});

test('partial OAuth error parameters are removed without exposing details', async ({
  page,
}) => {
  await page.goto(
    '/?error_code=otp_expired&error_description=synthetic-private',
  );
  await expect(page.getByRole('dialog')).toContainText(
    'authentication link is invalid or expired',
  );
  expect(new URL(page.url()).search).toBe('');
  await expect(page.getByRole('dialog')).not.toContainText('synthetic-private');
});
test('fragment-only OAuth error details are removed', async ({ page }) => {
  await page.goto('/#error_description=synthetic-private');
  await expect(page.getByRole('dialog')).toContainText(
    'authentication link is invalid or expired',
  );
  expect(new URL(page.url()).hash).toBe('');
});

test('query-string callback token is removed', async ({ page }) => {
  await page.goto('/?access_token=private-token&refresh_token=private-refresh');
  await expect(page.getByRole('dialog')).toContainText(
    'authentication link is invalid or expired',
  );
  expect(new URL(page.url()).search).toBe('');
});
