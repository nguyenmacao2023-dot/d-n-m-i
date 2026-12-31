// /api/giong: giọng nói của Sen. GET để đánh thức, POST { text } trả tệp mp3. Cách làm và hạn mức: docs/GIONG-SEN.md
import { createHandler } from './_tra-loi.mjs';
import { load } from './_may.mjs';

export default createHandler({ load });
