// Bản đồ cá nhân chế độ trên máy / Xem thử (bọc js/core/ban-do-ca-nhan.js).
import { listMyPins, saveMyPin, deleteMyPin, findPinBySource, MAX_LOCAL_PINS } from '../../core/ban-do-ca-nhan.js';

export const loadLocal = () => ({ mode: 'local', max: MAX_LOCAL_PINS, pins: listMyPins() });
export const saveLocal = (input) => saveMyPin(input);
export const removeLocal = (id) => deleteMyPin(id);
export const findLocalBySource = (sourceRef) => findPinBySource(sourceRef);
