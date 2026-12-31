# So các model AI cho Sen (đo 30/12/2026)

Bộ đề 24 câu (`tools/so-model.mjs` dựng ra `tools/so-model-de.json`), gửi đúng lời dặn và tài liệu mà ứng dụng gửi thật, chạy trên máy chủ bản thử, mỗi khóa một câu một lúc. Chấm mù: lúc chấm không thấy tên model, mỗi câu 0 tới 3 điểm. GPT tắt phần suy nghĩ như Sen đang dùng (`reasoning_effort: none`).

"Câu khó": ba câu tính tiền phòng, tính thứ, nói tiếng Quảng, mỗi câu hỏi ba lần. "Ra chữ đầu" và "xong" là mức giữa của 30 lượt.

| Model | Khóa | Điểm | Câu khó đúng | Ra chữ đầu | Xong | Lượt chờ quá 2,7 giây | Lâu nhất |
|---|---|---|---|---|---|---|---|
| glm-5.4 | chung | 93 | 9/9 | 2,0 giây | 3,1 giây | 2/30 | 2,9 giây |
| muse-ember-1.1 | chung | 92 | 8/9 | 3,2 giây | 3,4 giây | 23/30 | 4,9 giây |
| deepseek-v4.1-flash | chung | 92 | 7/9 | 1,6 giây | 2,6 giây | 2/30 | 5,1 giây |
| deepseek-v4.1-flash-1214 | chung | 91 | 8/9 | 1,8 giây | 2,5 giây | 0/30 | 2,6 giây |
| minimax-m4 | chung | 90 | 6/9 | 2,1 giây | 3,0 giây | 2/30 | 16,1 giây |
| gpt-6.1-sol | GPT | 88 | 3/9 | 1,9 giây | 3,0 giây | 4/30 | 4,9 giây |
| gpt-6.1-terra | GPT | 88 | 4/9 | 1,8 giây | 2,8 giây | 2/30 | 4,4 giây |
| gpt-6-luna | GPT | 86 | 5/9 | 1,9 giây | 3,1 giây | 5/30 | quá 30 giây |

- Điểm chênh vài điểm là trong mức hên xui (24 câu, một người chấm). Chênh rõ là ở câu khó và số lượt phải chờ.
- GPT hơn ở câu luật: ngắn, không đoán. Kém ở tính toán khi không được suy nghĩ, và cả ba bản đều nói sai câu tiếng Quảng "cho tôi xuống trạm kế".
- GLM có một câu lạc: hỏi bị cho nghỉ việc được ở lại mấy ngày thì chỉ sang bài mất thẻ.
- Muse Ember luôn suy nghĩ trước (khoảng 780 token mỗi câu) và không nhận ô `thinking`, `temperature` mà Sen đang gửi.
- Chưa đo: đọc ảnh, viết bài dài, giá tiền (nơi bán không trả giá trong câu trả lời).
