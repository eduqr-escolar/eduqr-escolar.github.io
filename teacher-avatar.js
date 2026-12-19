/* Private profile photo for the signed-in teacher. */
window.EduQRTeacherAvatar = (() => {
  const bucketName = 'eduqr-teacher-avatars';
  const imageSize = 144;
  const maxImageBytes = 64 * 1024;
  const maxSourceBytes = 20 * 1024 * 1024;
  const button = document.getElementById('teacherAvatarButton');
  const initials = document.getElementById('teacherAvatarInitials');
  const image = document.getElementById('teacherAvatarImage');
  const fileInput = document.getElementById('teacherAvatarFile');
  const removeButton = document.getElementById('teacherAvatarRemove');
  const status = document.getElementById('teacherAvatarStatus');

  let account = null;
  let imageUrl = '';

  function displayPhoto(blob) {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = blob ? URL.createObjectURL(blob) : '';
    if (imageUrl) image.src = imageUrl;
    else image.removeAttribute('src');
    image.hidden = !imageUrl;
    initials.hidden = Boolean(imageUrl);
    removeButton.hidden = !imageUrl;
    const label = imageUrl ? 'Trocar foto do perfil' : 'Escolher foto do perfil';
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function setEditing(editing) {
    button.disabled = editing;
    removeButton.disabled = editing;
  }

  function initialLetters(name, email) {
    const parts = (name || email?.split('@')[0] || 'Professor').split(/[\s._-]+/).filter(Boolean);
    const first = Array.from(parts[0] || 'Professor')[0];
    const last = parts.length > 1 ? Array.from(parts.at(-1))[0] : '';
    return (first + last).toLocaleUpperCase('pt-BR');
  }

  async function loadPhoto(profile) {
    try {
      const { data, error } = await profile.bucket.download(profile.path);
      if (profile === account && !profile.changed && !error && data?.size) displayPhoto(data);
    } catch {
      // The account remains usable with its initials if the photo is unavailable.
    }
  }

  function setAccount(user, name, client) {
    account = user ? {
      bucket: client.storage.from(bucketName),
      path: user.id + '/avatar.jpg',
      changed: false,
    } : null;
    status.textContent = '';
    fileInput.value = '';
    initials.textContent = user ? initialLetters(name, user.email) : '';
    displayPhoto(null);
    setEditing(false);
    if (account) void loadPhoto(account);
  }

  async function resizePhoto(file) {
    const sourceUrl = URL.createObjectURL(file);
    try {
      const source = new Image();
      source.src = sourceUrl;
      await source.decode();
      const side = Math.min(source.naturalWidth, source.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = imageSize;
      const painter = canvas.getContext('2d');
      painter.fillStyle = '#fff';
      painter.fillRect(0, 0, imageSize, imageSize);
      painter.drawImage(
        source, (source.naturalWidth - side) / 2, (source.naturalHeight - side) / 2, side, side,
        0, 0, imageSize, imageSize
      );
      return await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    } finally {
      URL.revokeObjectURL(sourceUrl);
    }
  }

  button.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', async () => {
    const profile = account;
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!profile || !file || button.disabled) return;
    if (file.size > maxSourceBytes) {
      status.textContent = 'Escolha uma imagem de até 20 MB.';
      return;
    }

    setEditing(true);
    status.textContent = 'Preparando foto…';
    try {
      const blob = await resizePhoto(file).catch(() => null);
      if (profile !== account) return;
      if (!blob || blob.type !== 'image/jpeg' || blob.size > maxImageBytes) {
        status.textContent = 'Não foi possível ler essa imagem. Escolha outra foto.';
        return;
      }
      status.textContent = 'Salvando foto…';
      const { error } = await profile.bucket.upload(profile.path, blob, {
        contentType: 'image/jpeg', cacheControl: '0', upsert: true,
      });
      if (error) throw error;
      if (profile !== account) return;
      profile.changed = true;
      displayPhoto(blob);
      status.textContent = 'Foto salva.';
    } catch {
      if (profile === account) status.textContent = 'Não foi possível salvar a foto. Tente novamente.';
    } finally {
      if (profile === account) setEditing(false);
    }
  });

  removeButton.addEventListener('click', async () => {
    const profile = account;
    if (!profile || button.disabled) return;
    setEditing(true);
    status.textContent = 'Removendo foto…';
    try {
      const { error } = await profile.bucket.remove([profile.path]);
      if (error) throw error;
      if (profile !== account) return;
      profile.changed = true;
      displayPhoto(null);
      status.textContent = 'Foto removida.';
    } catch {
      if (profile === account) status.textContent = 'Não foi possível remover a foto. Tente novamente.';
    } finally {
      if (profile === account) setEditing(false);
    }
  });

  image.addEventListener('error', () => {
    if (imageUrl) displayPhoto(null);
  });

  return { setAccount };
})();
