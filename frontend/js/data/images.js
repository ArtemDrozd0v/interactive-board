(function (root) {
  'use strict';

  function mount(app) {
    const { $ } = BoardUI;
    $('#image-file').onchange = async (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (!file) {
        return;
      }
      if (!/^image\/(png|jpeg|webp|gif|avif|bmp)$/.test(file.type)) {
        app.notify('Выберите PNG, JPEG, WebP, GIF, AVIF или BMP');
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        app.notify('Выберите изображение до 3 МБ');
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => app.notify('Не удалось прочитать изображение. Выберите другой файл.');
      reader.onload = () => {
        const image = new Image();
        image.onerror = () =>
          app.notify('Файл повреждён или не поддерживается. Выберите другое изображение.');
        image.onload = () => {
          if (!image.naturalWidth || !image.naturalHeight) {
            app.notify('Изображение имеет недопустимый размер.');
            return;
          }
          app.add('image', null, reader.result, {
            imageRatio: image.naturalWidth / image.naturalHeight,
          });
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
      event.target.value = '';
    };
  }
  const api = {
    mount,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BoardImages = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
