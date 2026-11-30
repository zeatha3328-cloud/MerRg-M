/* MER RG VIP Supabase bridge. Browser uses publishable key only. */
(() => {
  const SUPABASE_URL = 'https://ikhudurenjvxtyipkcov.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_hJNmHJSyI68I3l1m4VZerg_FClnorAT';
  if (!window.supabase?.createClient) {
    alert('មិនអាចផ្ទុក Supabase បានទេ។ សូមពិនិត្យ Internet connection។');
    return;
  }
  window.MER_SUPABASE_MODE = true;
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  window.MER_DB = db;
  const msg = (en, km) => alert(appLanguage === 'en' ? en : km);
  const installationId = () => {
    let id = localStorage.getItem('merInstallationId');
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('merInstallationId', id); }
    return id;
  };
  let remoteVipExpiry = 0;
  let adminBusy = false;

  async function loadProfile(user) {
    const { data, error } = await db.from('profiles').select('id, account_id, display_name').eq('id', user.id).single();
    if (error) throw error;
    const { data: bound, error: bindError } = await db.rpc('bind_device', { p_installation_id: installationId() });
    if (bindError) throw bindError;
    if (bound !== true) { await db.auth.signOut(); throw new Error('គណនីនេះត្រូវបានភ្ជាប់ជាមួយទូរសព្ទផ្សេងរួចហើយ។'); }
    const u = { name: data.display_name || user.user_metadata?.display_name || 'MER RG User', email: user.email || '', userId: String(data.account_id || ''), avatar: '' };
    setCurrentUser(u); currentUser.userId = u.userId;
    localStorage.setItem('merCurrentUser', JSON.stringify(currentUser));
    await refreshRemoteOrders();
    const { data: vipRows, error: vipError } = await db.from('vip_subscriptions').select('expires_at').eq('user_id', user.id).eq('status', 'active').gt('expires_at', new Date().toISOString()).order('expires_at', { ascending: false }).limit(1);
    if (vipError) throw vipError;
    remoteVipExpiry = vipRows?.length ? new Date(vipRows[0].expires_at).getTime() : 0;
    getVipExpiry = () => remoteVipExpiry;
    hasActiveVip = () => remoteVipExpiry > Date.now();
    renderProfilePanel();
  }

  async function refreshRemoteOrders() {
    const { data: { user } } = await db.auth.getUser();
    if (!user) return;
    const { data, error } = await db.from('payment_requests').select('id, plan_code, amount, currency, payment_reference, status, created_at').eq('user_id', user.id).order('created_at', { ascending: false });
    if (error) throw error;
    orders = (data || []).map(r => ({ id:r.id, plan:r.plan_code, price:Number(r.amount), days:0, receiptUrl:r.payment_reference||'', createdAt:r.created_at, status:r.status, orderCode:String(r.id).slice(0,8) }));
    renderMyOrders();
  }

  window.MER_SUPABASE_AUTH = async function(event) {
    event.preventDefault();
    const email = $('authEmail').value.trim().toLowerCase();
    const password = $('authPassword').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg('Enter a valid email address.', 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលឱ្យបានត្រឹមត្រូវ។');
    let authenticated = false;
    try {
      let result;
      if (authMode === 'register') {
        const name = $('authName').value.trim();
        if (!name) return msg('Enter your account name.', 'សូមបញ្ចូលឈ្មោះគណនី។');
        result = await db.auth.signUp({
          email,
          password,
          options: { data: { display_name: name } }
        });
        if (result.error) throw result.error;

        // Supabase returns a session immediately only when Email Confirmations
        // are disabled for this project. If no session is returned, try a normal
        // password sign-in; this can work for an already-confirmed account but
        // cannot bypass Supabase's email-confirmation requirement.
        if (!result.data.session) {
          const signInResult = await db.auth.signInWithPassword({ email, password });
          if (signInResult.error) {
            const confirmationRequired =
              /confirm|not confirmed|email_not_confirmed/i.test(
                `${signInResult.error.message || ''} ${signInResult.error.code || ''}`
              );
            if (confirmationRequired) {
              return msg(
                'Account created, but Supabase still requires email confirmation. In Supabase Dashboard, open Authentication > Providers > Email and turn off Confirm email, then try registering again.',
                'បានបង្កើតគណនីហើយ ប៉ុន្តែ Supabase នៅតែទាមទារឱ្យបញ្ជាក់អ៊ីមែល។ សូមចូល Supabase Dashboard > Authentication > Providers > Email ហើយបិទ Confirm email រួចសាកល្បងម្ដងទៀត។'
              );
            }
            throw signInResult.error;
          }
          result = signInResult;
        }
      } else {
        result = await db.auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
      }
      if (!result.data.user) throw new Error('មិនអាចរកព័ត៌មានគណនីបានទេ។');
      authenticated = true;
      await loadProfile(result.data.user);
      if ($('rememberAccount').checked) localStorage.setItem('merRememberedEmail', email); else localStorage.removeItem('merRememberedEmail');
      $('loginModal').classList.add('hidden'); $('authForm').reset();
      msg('Signed in successfully.', 'ចូលគណនីបានជោគជ័យ។');
    } catch (error) {
      if (authenticated) await db.auth.signOut();
      msg(error.message || 'Authentication failed.', error.message || 'ការចូលគណនីមិនបានជោគជ័យទេ។');
    }
  };

  window.MER_SUPABASE_ORDER = async function(event) {
    event.preventDefault(); if (!selectedPlan) return;
    try {
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error('សូមចូលគណនីជាមុនសិន។');

      // Receipt URL is optional. When supplied, accept only ordinary web links.
      const receiptUrl = ($('receiptUrl')?.value || '').trim();
      let safeReceiptUrl = null;
      if (receiptUrl) {
        let parsedReceiptUrl;
        try { parsedReceiptUrl = new URL(receiptUrl); }
        catch { throw new Error('សូមបញ្ចូលតំណភ្ជាប់បង្កាន់ដៃឱ្យបានត្រឹមត្រូវ។'); }
        if (!['https:', 'http:'].includes(parsedReceiptUrl.protocol)) {
          throw new Error('តំណភ្ជាប់បង្កាន់ដៃត្រូវចាប់ផ្តើមដោយ https:// ឬ http://។');
        }
        if (receiptUrl.length > 2048) throw new Error('តំណភ្ជាប់វែងពេក។');
        safeReceiptUrl = parsedReceiptUrl.href;
      }

      const { error } = await db.from('payment_requests').insert({
        user_id:user.id,
        plan_code:selectedPlan.plan,
        amount:Number(selectedPlan.price),
        currency:'USD',
        payment_reference:safeReceiptUrl,
        status:'pending'
      });
      if (error) throw error;
      await refreshRemoteOrders(); $('paymentModal').classList.add('hidden');
      msg('Request submitted. VIP remains pending until an administrator verifies payment.', 'បានផ្ញើសំណើរួចហើយ។ VIP នៅ Pending រហូតដល់ Admin ផ្ទៀងផ្ទាត់ការទូទាត់។');
    } catch (error) { msg(error.message || 'Could not submit request.', error.message || 'មិនអាចផ្ញើសំណើបានទេ។'); }
  };

  function showAdminLogin() {
    $('adminPasswordModal').classList.remove('hidden');
    $('adminPasswordInput').value = ''; $('adminEmailInput').value = '';
    $('adminPasswordError').classList.add('hidden'); $('adminEmailInput').focus();
  }
  window.MER_ADMIN_LOGIN = showAdminLogin;

  async function loadAdminPayments() {
    const box = $('adminOrders');
    box.innerHTML = '<p class="muted">កំពុងទាញយកសំណើទូទាត់...</p>';
    const { data, error } = await db.rpc('admin_list_payment_requests');
    if (error) { box.innerHTML = `<p class="warning-note">${escapeHtml(error.message)}</p>`; return; }
    if (!data?.length) { box.innerHTML = '<p class="muted">មិនទាន់មានការស្នើសុំទេ។</p>'; return; }
    box.innerHTML = data.map(r => `<div class="order-row"><div><strong>${escapeHtml(r.plan_code)} · $${Number(r.amount).toFixed(2)}</strong><br><small>អ្នកទិញ៖ ${escapeHtml(r.display_name || '—')} · ID: ${escapeHtml(r.account_id || '—')}</small><br><small>លេខបញ្ជាទិញ៖ ${escapeHtml(String(r.id).slice(0,8))}</small>${r.payment_reference ? `<br><small><a href="${escapeHtml(r.payment_reference)}" target="_blank" rel="noopener noreferrer">មើលបង្កាន់ដៃ/លេខយោង</a></small>` : ''}<br><small>${new Date(r.created_at).toLocaleString()}</small><br><span class="status-${escapeHtml(r.status)}">${escapeHtml(r.status)}</span></div><div class="admin-order-actions">${r.status === 'pending' ? `<button class="approve" data-admin-review="approved" data-payment-id="${r.id}">អនុម័ត</button><button class="reject" data-admin-review="rejected" data-payment-id="${r.id}">បដិសេធ</button>` : '<small class="muted">បានដំណើរការ</small>'}</div></div>`).join('');
  }


  // Movies are stored centrally in Supabase; the browser only keeps saved-item preferences.
  let remoteMovies = [];
  let editingRemoteMovieId = null;
  const fromMovieRow = (r) => ({
    id: String(r.id), title: r.title, type: r.type, access: r.access,
    genre: r.genre || 'General', year: r.year || '', poster: r.poster_url || '',
    video: r.video_url || '', videoPath: r.video_path || '', description: r.description || ''
  });
  async function loadRemoteMovies() {
    const { data, error } = await db.from('movies')
      .select('id,title,type,access,genre,year,poster_url,video_url,video_path,description,is_published,created_at')
      .eq('is_published', true).order('created_at', { ascending: false });
    if (error) throw error;
    remoteMovies = (data || []).map(fromMovieRow);
    movies = remoteMovies;
    render();
    updateAdmin();
  }
  async function loadAdminMovies() {
    const box = $('adminMovieList');
    box.innerHTML = '<p class="muted">កំពុងទាញយកបញ្ជីរឿង...</p>';
    const { data, error } = await db.from('movies')
      .select('id,title,type,access,genre,year,poster_url,video_url,video_path,description,is_published,created_at')
      .order('created_at', { ascending: false });
    if (error) { box.innerHTML = `<p class="warning-note">${escapeHtml(error.message)}</p>`; return; }
    movies = (data || []).map(fromMovieRow);
    updateAdmin(); render();
  }
  // Replace the old browser-only movie form handler with Supabase CRUD.
  $('movieForm').onsubmit = async (event) => {
    event.preventDefault();
    const videoUrl = $('newVideo').value.trim();
    const videoFile = $('newVideoFile').files?.[0] || null;
    const posterUrl = $('newPoster').value.trim();
    if (videoFile && (videoFile.type !== 'video/mp4' && !videoFile.name.toLowerCase().endsWith('.mp4'))) {
      alert('សូមជ្រើសរើសឯកសារ MP4 ប៉ុណ្ណោះ។'); return;
    }
    if (videoFile && videoUrl) { alert('សូមជ្រើសរើស Upload MP4 ឬដាក់ URL មួយប៉ុណ្ណោះ។'); return; }
    for (const url of [videoUrl, posterUrl].filter(Boolean)) {
      try { const parsed = new URL(url); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(); }
      catch { alert('សូមបញ្ចូល URL ដែលត្រឹមត្រូវ (https://...)'); return; }
    }
    const payload = {
      title: $('newTitle').value.trim(), type: $('newType').value,
      access: $('newAccess').value, genre: $('newGenre').value.trim() || 'General',
      year: String(new Date().getFullYear()), poster_url: posterUrl || null,
      video_url: videoUrl || null, description: $('newDescription').value.trim(),
      is_published: true
    };
    try {
      const status = $('videoUploadStatus');
      let uploadedPath = null;
      if (videoFile) {
        status.textContent = 'កំពុង Upload វីដេអូ... សូមកុំបិទទំព័រ។';
        const safeName = videoFile.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-100) || 'video.mp4';
        uploadedPath = `${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await db.storage.from('mer-rg-videos').upload(uploadedPath, videoFile, { contentType: 'video/mp4', upsert: false });
        if (uploadError) throw uploadError;
        payload.video_path = uploadedPath;
        payload.video_url = null;
      } else if (videoUrl) {
        payload.video_path = null;
      }
      let result;
      if (editingRemoteMovieId) {
        result = await db.from('movies').update(payload).eq('id', editingRemoteMovieId);
      } else {
        result = await db.from('movies').insert(payload);
      }
      if (result.error) {
        if (uploadedPath) await db.storage.from('mer-rg-videos').remove([uploadedPath]);
        throw result.error;
      }
      status.textContent = 'បានរក្សាទុករឿងជោគជ័យ។';
      editingRemoteMovieId = null;
      $('movieForm').reset();
      $('videoUploadStatus').textContent = 'ជ្រើសរើសឯកសារ MP4។';
      $('movieForm').querySelector('button[type="submit"]').textContent = '＋ បន្ថែមរឿង';
      await loadAdminMovies();
      alert('បានរក្សាទុករឿងក្នុង Supabase ជោគជ័យ។');
    } catch (error) { alert(error.message || 'មិនអាចរក្សាទុករឿងបានទេ។'); }
  };
  // Remove the old local-only click listener before installing the remote editor.
  const oldMovieList = $('adminMovieList');
  const cleanMovieList = oldMovieList.cloneNode(true);
  oldMovieList.parentNode.replaceChild(cleanMovieList, oldMovieList);
  cleanMovieList.addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit-movie]');
    const del = event.target.closest('[data-delete-movie]');
    if (edit) {
      const m = movies.find(x => String(x.id) === String(edit.dataset.editMovie));
      if (!m) return;
      editingRemoteMovieId = m.id;
      $('newTitle').value = m.title; $('newType').value = m.type;
      $('newAccess').value = m.access || 'free'; $('newGenre').value = m.genre || '';
      $('newPoster').value = m.poster || ''; $('newVideo').value = m.video || ''; $('newVideoFile').value = ''; $('videoUploadStatus').textContent = m.videoPath ? 'រឿងនេះមានវីដេអូក្នុង Storage។ ជ្រើសឯកសារថ្មីដើម្បីជំនួស។' : 'ជ្រើសរើសឯកសារ MP4។';
      $('newDescription').value = m.description || '';
      $('movieForm').querySelector('button[type="submit"]').textContent = 'រក្សាទុកការកែប្រែ';
      $('movieForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (del) {
      const id = del.dataset.deleteMovie;
      const m = movies.find(x => String(x.id) === String(id));
      if (!m || !confirm(`តើអ្នកពិតជាចង់លុបរឿង "${m.title}" មែនទេ?`)) return;
      try {
        const { error } = await db.from('movies').delete().eq('id', id);
        if (error) throw error;
        await loadAdminMovies();
      } catch (error) { alert(error.message || 'មិនអាចលុបរឿងបានទេ។'); }
    }
  });

  $('adminPasswordForm').onsubmit = async (event) => {
    event.preventDefault();
    if (adminBusy) return; adminBusy = true;
    const errorBox = $('adminPasswordError'); errorBox.classList.add('hidden');
    try {
      // Reuse the authenticated session created by the normal Login form.
      // Do not authenticate a second time or sign the user out.
      const { data: { user }, error: userError } = await db.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('សូមចូលគណនីតាម Login ធម្មតាជាមុនសិន រួចចូល Admin ម្ដងទៀត។');
      const { data: allowed, error: roleError } = await db.rpc('is_mer_admin');
      if (roleError) throw roleError;
      if (allowed !== true) throw new Error('គណនីនេះមិនមានសិទ្ធិ Admin ទេ។');
      adminUnlocked = true;
      $('adminPasswordModal').classList.add('hidden'); $('adminPasswordForm').reset();
      $('appMain').classList.add('hidden'); $('adminView').classList.remove('hidden');
      currentPage = 'admin'; updateAdmin(); await loadAdminMovies(); await loadAdminPayments();
    } catch (error) {
      errorBox.textContent = error.message || 'មិនអាចចូល Admin បានទេ.'; errorBox.classList.remove('hidden');
    } finally { adminBusy = false; }
  };

  $('adminOrders').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-admin-review]'); if (!button || button.disabled) return;
    const decision = button.dataset.adminReview;
    const paymentId = button.dataset.paymentId;
    const prompt = decision === 'approved' ? 'សូមពិនិត្យប្រាក់ចូលពិតប្រាកដ មុនអនុម័ត។ តើបន្តទេ?' : 'តើអ្នកពិតជាចង់បដិសេធសំណើនេះមែនទេ?';
    if (!confirm(prompt)) return;
    button.disabled = true;
    try {
      const { data, error } = await db.rpc('admin_review_payment', { p_payment_id:paymentId, p_decision:decision });
      if (error) throw error;
      if (data !== true) throw new Error('មិនអាចដំណើរការសំណើនេះបានទេ។');
      await loadAdminPayments();
    } catch (error) { alert(error.message || 'មានបញ្ហាក្នុងការអនុម័ត។'); button.disabled = false; }
  });

  $('adminLogout').onclick = null;
  $('adminLogout').addEventListener('click', async () => {
    adminUnlocked = false;
    await db.auth.signOut();
    $('adminView').classList.add('hidden'); $('appMain').classList.remove('hidden');
    $('hero').classList.remove('hidden'); $('movieGrid').parentElement.classList.remove('hidden'); $('plansView').classList.add('hidden');
    navigate('home');
  });

  $('authForm').onsubmit = window.MER_SUPABASE_AUTH;
  $('googleAuth').disabled = true;
  $('forgotPassword').onclick = async () => {
    const email = $('authEmail').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg('Enter your email address first.', 'សូមបញ្ចូលអ៊ីមែលរបស់អ្នកជាមុនសិន។');
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) return msg(error.message, error.message);
    msg('Password reset email sent. Check your inbox.', 'បានផ្ញើអ៊ីមែលសម្រាប់កំណត់ពាក្យសម្ងាត់ឡើងវិញ។ សូមពិនិត្យ Gmail។');
  };
  loadRemoteMovies().catch(error => console.warn('Could not load Supabase movies:', error));

  db.auth.getSession().then(async ({ data, error }) => {
    if (error) { console.warn('Supabase session check failed:', error); return; }
    if (data.session?.user && data.session.user.email) {
      try { await loadProfile(data.session.user); }
      catch (e) {
        await db.auth.signOut();
        currentUser = null;
        localStorage.removeItem('merCurrentUser');
        updateLoginButton();
        msg(e.message, e.message);
      }
    } else {
      // Do not trust an old browser-only login record when Supabase has no session.
      currentUser = null;
      localStorage.removeItem('merCurrentUser');
      updateLoginButton();
    }
  });
  db.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      currentUser = null; adminUnlocked = false;
      localStorage.removeItem('merCurrentUser');
      renderProfilePanel(); updateLoginButton();
    }
  });
  const oldProfileAction = handleProfileAction;
  handleProfileAction = function(action) {
    if (action === 'logout') {
      if (!confirm(appLanguage === 'en' ? 'Log out of this account?' : 'តើអ្នកចង់ចាកចេញពីគណនីមែនទេ?')) return;
      db.auth.signOut().then(({ error }) => { if (error) msg(error.message, error.message); }); return;
    }
    return oldProfileAction(action);
  };

  // ---------- Local-only feature migration and Supabase-backed preferences ----------
  let activeAuthUserId = null;
  let remotePaymentConfigLoaded = false;
  const safeJson = (key, fallback) => { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; } catch (_) { return fallback; } };

  async function loadSavedMovies() {
    const { data: { user } } = await db.auth.getUser();
    if (!user) { saved = []; render(); updateAdmin(); return; }
    const { data, error } = await db.from('user_saved_movies').select('movie_id').eq('user_id', user.id);
    if (error) throw error;
    saved = (data || []).map(row => String(row.movie_id));
    render(); updateAdmin();
  }

  async function saveMoviePreference(movieId, shouldSave) {
    const { data: { user } } = await db.auth.getUser();
    if (!user) throw new Error('សូមចូលគណនីជាមុនសិន ដើម្បីរក្សាទុករឿង។');
    const id = String(movieId);
    if (shouldSave) {
      const { error } = await db.from('user_saved_movies').upsert({ user_id:user.id, movie_id:id }, { onConflict:'user_id,movie_id', ignoreDuplicates:true });
      if (error) throw error;
    } else {
      const { error } = await db.from('user_saved_movies').delete().eq('user_id', user.id).eq('movie_id', id);
      if (error) throw error;
    }
    await loadSavedMovies();
  }

  async function loadPaymentConfig() {
    const { data, error } = await db.from('mer_app_settings').select('setting_value').eq('setting_key','payment').maybeSingle();
    if (error) throw error;
    if (data?.setting_value) {
      paymentConfig = { ...paymentConfig, ...data.setting_value };
      remotePaymentConfigLoaded = true;
    }
    if ($('khqrImageUrl')) $('khqrImageUrl').value = paymentConfig.khqrImageUrl || '';
    if ($('abaAccountName')) $('abaAccountName').value = paymentConfig.abaAccountName || '';
    if ($('abaAccountInfo')) $('abaAccountInfo').value = paymentConfig.abaAccountInfo || '';
    renderPaymentInstructions();
  }

  $('paymentSettingsForm').onsubmit = async (event) => {
    event.preventDefault();
    try {
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error('សូមចូលគណនី Admin ជាមុនសិន។');
      const { data: allowed, error: roleError } = await db.rpc('is_mer_admin');
      if (roleError) throw roleError;
      if (allowed !== true) throw new Error('គណនីនេះមិនមានសិទ្ធិ Admin ទេ។');
      const nextConfig = {
        khqrImageUrl: $('khqrImageUrl').value.trim(),
        abaAccountName: $('abaAccountName').value.trim(),
        abaAccountInfo: $('abaAccountInfo').value.trim()
      };
      if (nextConfig.khqrImageUrl && !/^(https?:\/\/|assets-aba-khqr\.png$)/i.test(nextConfig.khqrImageUrl)) throw new Error('សូមប្រើ HTTPS URL ឬឈ្មោះរូប assets-aba-khqr.png។');
      const { error } = await db.from('mer_app_settings').upsert({ setting_key:'payment', setting_value:nextConfig, updated_at:new Date().toISOString(), updated_by:user.id }, { onConflict:'setting_key' });
      if (error) throw error;
      paymentConfig = nextConfig; remotePaymentConfigLoaded = true; renderPaymentInstructions();
      alert('បានរក្សាទុកព័ត៌មាន KHQR/ABA ក្នុង Supabase ជោគជ័យ។');
    } catch (error) { alert(error.message || 'មិនអាចរក្សាទុកការកំណត់ទូទាត់បានទេ។'); }
  };

  // Legacy migration is conservative and idempotent: never migrate passwords or grant VIP.
  async function migrateLegacyUserData(user) {
    const marker = `merLegacyMigrated:${user.id}`;
    if (localStorage.getItem(marker) === 'done') return;
    const legacyUser = safeJson('merCurrentUser', null);
    if (legacyUser && legacyUser.email && legacyUser.email.toLowerCase() === (user.email || '').toLowerCase() && legacyUser.name) {
      const profilePatch = { display_name: String(legacyUser.name).slice(0,80) };
      if (typeof legacyUser.avatar === 'string' && legacyUser.avatar.startsWith('data:image/')) {
        try {
          const response = await fetch(legacyUser.avatar); const blob = await response.blob();
          if (blob.size <= 2 * 1024 * 1024 && /^image\/(png|jpeg|webp)$/.test(blob.type)) {
            const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
            const path = `${user.id}/avatar.${ext}`;
            const { error: uploadError } = await db.storage.from('mer-rg-avatars').upload(path,blob,{upsert:true,contentType:blob.type});
            if (!uploadError) {
              profilePatch.avatar_url = path;
            }
          }
        } catch (avatarError) { console.warn('Legacy avatar was not migrated:', avatarError.message); }
      }
      const { error } = await db.from('profiles').update(profilePatch).eq('id', user.id);
      if (error) console.warn('Legacy profile was not fully migrated:', error.message);
      if (profilePatch.avatar_url) {
        const { data: signedAvatar } = await db.storage.from('mer-rg-avatars').createSignedUrl(profilePatch.avatar_url, 3600);
        if (signedAvatar?.signedUrl) currentUser.avatar = signedAvatar.signedUrl;
      }
    }

    // Migrate real legacy movie entries only for an authenticated administrator.
    // Empty built-in demo cards are deliberately skipped.
    const legacyMovies = safeJson('merMovies', []);
    const { data: isAdmin } = await db.rpc('is_mer_admin');
    if (isAdmin === true && Array.isArray(legacyMovies)) {
      const { data: existingMovies, error: existingError } = await db.from('movies').select('title').limit(1000);
      if (!existingError) {
        const existingTitles = new Set((existingMovies || []).map(m => String(m.title || '').trim().toLowerCase()));
        const starterTitles = new Set(['midnight story','red horizon','love in seoul','the last promise','funny days']);
        for (const m of legacyMovies) {
          const title = String(m.title || '').trim();
          if (!title || existingTitles.has(title.toLowerCase())) continue;
          if (starterTitles.has(title.toLowerCase()) && !m.video && !m.poster) continue;
          if (!m.video && !m.poster) continue;
          const payload = { title:title.slice(0,200), type:m.type === 'series' ? 'series' : 'movie', access:m.access === 'vip' ? 'vip' : 'free', genre:String(m.genre || 'General').slice(0,80), year:String(m.year || ''), poster_url:m.poster || null, video_url:m.video || null, description:String(m.description || '').slice(0,5000), is_published:true };
          const { error: insertError } = await db.from('movies').insert(payload);
          if (!insertError) existingTitles.add(title.toLowerCase());
          else console.warn('Legacy movie was not migrated:', title, insertError.message);
        }
      }
      // Import old payment display settings only if no central setting exists yet.
      const { data: currentSettings, error: settingsError } = await db.from('mer_app_settings').select('setting_key').eq('setting_key','payment').maybeSingle();
      if (!settingsError && !currentSettings) {
        const legacyConfig = safeJson('merPaymentConfig', null);
        if (legacyConfig && typeof legacyConfig === 'object') {
          const { error: settingsInsertError } = await db.from('mer_app_settings').insert({ setting_key:'payment', setting_value:legacyConfig, updated_by:user.id });
          if (settingsInsertError) console.warn('Legacy payment settings were not migrated:', settingsInsertError.message);
        }
      }
    }

    // Match old saved IDs to Supabase movies by title, never by old numeric IDs.
    const oldMovies = safeJson('merMovies', []);
    const oldSaved = safeJson('merSaved', []);
    if (Array.isArray(oldMovies) && Array.isArray(oldSaved) && oldSaved.length) {
      const wantedTitles = oldMovies.filter(m => oldSaved.map(String).includes(String(m.id))).map(m => String(m.title || '').trim().toLowerCase()).filter(Boolean);
      if (wantedTitles.length) {
        const { data: remote, error } = await db.from('movies').select('id,title').limit(1000);
        if (!error && remote?.length) {
          const titleSet = new Set(wantedTitles);
          const rows = remote.filter(m => titleSet.has(String(m.title || '').trim().toLowerCase())).map(m => ({ user_id:user.id, movie_id:m.id }));
          if (rows.length) {
            const { error: saveError } = await db.from('user_saved_movies').upsert(rows, { onConflict:'user_id,movie_id', ignoreDuplicates:true });
            if (saveError) console.warn('Legacy saved movies migration:', saveError.message);
          }
        }
      }
    }

    // Import only old pending requests, with a stable unique legacy_key. Never import
    // locally marked approved requests, since local status is not proof of payment.
    const oldOrders = safeJson('merOrders', []);
    if (Array.isArray(oldOrders)) {
      const pending = oldOrders.filter(o => o && String(o.status).toLowerCase() === 'pending' && Number(o.price) > 0 && o.plan);
      for (const o of pending) {
        const legacyKey = `local:${String(o.id || o.orderCode || '').slice(0,100)}`;
        if (legacyKey === 'local:') continue;
        const payload = {
          user_id:user.id, plan_code:String(o.plan).slice(0,40), amount:Number(o.price), currency:'USD',
          payment_reference: (typeof o.receiptUrl === 'string' && /^https?:\/\//i.test(o.receiptUrl)) ? o.receiptUrl.slice(0,2048) : null,
          status:'pending', legacy_key:legacyKey
        };
        const { error } = await db.from('payment_requests').upsert(payload, { onConflict:'legacy_key', ignoreDuplicates:true });
        if (error) console.warn('Legacy pending order was not migrated:', error.message);
      }
    }
    localStorage.setItem(marker, 'done');
  }

  // Replace browser-only save buttons with per-account Supabase preferences.
  $('movieGrid').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-save]');
    if (!button) return;
    event.stopImmediatePropagation();
    const id = String(button.dataset.save);
    const willSave = !saved.map(String).includes(id);
    try { await saveMoviePreference(id, willSave); }
    catch (error) { alert(error.message || 'មិនអាចរក្សាទុករឿងបានទេ។'); }
  }, true);

  const previousProfileAction = handleProfileAction;
  handleProfileAction = async function(action) {
    const { data: { user } } = await db.auth.getUser();
    if (!user) { if (action !== 'logout') msg('Please log in first.', 'សូមចូលគណនីជាមុនសិន។'); return; }
    if (action === 'edit') {
      const name = prompt('បញ្ចូលឈ្មោះគណនីថ្មី៖', currentUser?.name || '');
      if (name === null || !name.trim()) return;
      const cleanName = name.trim().slice(0,80);
      const { error } = await db.from('profiles').update({ display_name:cleanName }).eq('id',user.id);
      if (error) return msg(error.message,error.message);
      currentUser.name = cleanName; localStorage.setItem('merCurrentUser',JSON.stringify(currentUser)); renderProfilePanel();
      return;
    }
    if (action === 'password') {
      const next = prompt('បញ្ចូលពាក្យសម្ងាត់ថ្មី (យ៉ាងតិច 6 តួអក្សរ)៖');
      if (!next) return;
      if (next.length < 6) return msg('Password must be at least 6 characters.','ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 តួអក្សរ។');
      const { error } = await db.auth.updateUser({ password:next });
      if (error) return msg(error.message,error.message);
      return msg('Password updated securely.','បានប្ដូរពាក្យសម្ងាត់ក្នុង Supabase Auth ជោគជ័យ។');
    }
    if (action === 'vip' || action === 'payments') {
      await refreshRemoteOrders();
      return previousProfileAction(action);
    }
    return previousProfileAction(action);
  };

  // Store profile avatar in private Storage rather than a base64 localStorage blob.
  // Delegate from document because renderProfilePanel recreates the file input.
  document.addEventListener('change', async (event) => {
    if (!event.target || event.target.id !== 'profileAvatarInput') return;
    const file = event.target.files?.[0]; if (!file) return;
    if (file.size > 2 * 1024 * 1024) return msg('Choose an image under 2 MB.','សូមជ្រើសរើសរូបភាពតូចជាង 2MB។');
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return msg('Use PNG, JPEG, or WebP.','សូមប្រើរូប PNG, JPEG ឬ WebP។');
    try {
      const { data: { user } } = await db.auth.getUser(); if (!user) throw new Error('សូមចូលគណនីជាមុនសិន។');
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await db.storage.from('mer-rg-avatars').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'});
      if (uploadError) throw uploadError;
      const { error: profileError } = await db.from('profiles').update({ avatar_url:path }).eq('id',user.id);
      if (profileError) throw profileError;
      const { data: signedAvatar, error: signedError } = await db.storage.from('mer-rg-avatars').createSignedUrl(path, 3600);
      if (signedError) throw signedError;
      currentUser.avatar = signedAvatar.signedUrl; localStorage.setItem('merCurrentUser',JSON.stringify(currentUser)); renderProfilePanel();
    } catch (error) { msg(error.message || 'មិនអាចរក្សាទុករូប Profile បានទេ។',error.message || 'មិនអាចរក្សាទុករូប Profile បានទេ។'); }
  });

  // Load all remote personal data after a successful auth/profile load.
  const originalLoadProfile = loadProfile;
  loadProfile = async function(user) {
    await originalLoadProfile(user);
    activeAuthUserId = user.id;
    const { data: profile, error } = await db.from('profiles').select('avatar_url,display_name').eq('id',user.id).single();
    if (error) throw error;
    if (profile?.avatar_url) {
      const storedAvatar = String(profile.avatar_url);
      if (/^https?:\/\//i.test(storedAvatar)) {
        currentUser.avatar = storedAvatar; // Backward compatibility for existing profile URLs.
      } else {
        const { data: signedAvatar, error: signedError } = await db.storage.from('mer-rg-avatars').createSignedUrl(storedAvatar, 3600);
        if (!signedError && signedAvatar?.signedUrl) currentUser.avatar = signedAvatar.signedUrl;
      }
      localStorage.setItem('merCurrentUser',JSON.stringify(currentUser));
    }
    await migrateLegacyUserData(user);
    await Promise.all([loadSavedMovies(), loadPaymentConfig()]);
    await refreshRemoteOrders();
    renderProfilePanel();
  };

  // On startup, public payment details can be loaded even before login.
  loadPaymentConfig().catch(error => console.warn('Payment config not loaded:',error.message));

})();
