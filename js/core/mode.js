// Ứng dụng chỉ còn một giao diện (trước đây có Cơ bản và Nâng cao). Máy từng chọn Cơ bản cũng tự sang giao diện này, không mất dữ liệu nào.
// css/mau.css và css/night.css vẫn bám vào [data-mode='advanced'] nên giữ nhãn đó trên thẻ html.
export const applyMode = () => { document.documentElement.dataset.mode = 'advanced'; };
