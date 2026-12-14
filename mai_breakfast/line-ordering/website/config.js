// ============================================
//  北大麥香 線上點餐 — 設定檔
//  只需要改這個檔案裡「引號中間」的內容
// ============================================
const CONFIG = {
  SHOP_NAME: '北大麥香',
  ADDRESS: '新北市三峽區大學路76號',
  PHONE: '0966771422',

  // 第 2 步完成後，把 Google Apps Script「網頁應用程式網址」貼在這裡
  // 留空 = 試用模式（訂單只存在這台手機/電腦，方便先看看效果）
  API_URL: 'https://script.google.com/macros/s/AKfycbyKtWm7nFAbN1-mFTaYiVX2ReT7qb5qrTKGqky2E-7iONrolrWx98SpsaJ-4DrOczrv/exec',

  // 第 4 步完成後，把 LINE 的 LIFF ID 貼在這裡（例如 '2001234567-AbCdEfGh'）
  // 留空也能用，只是客人下單後不會自動在 LINE 聊天室留下訂單訊息
  LIFF_ID: '2013164239-0didwS4b',

  // 自訂取餐時間：從現在起最早幾分鐘後、最晚幾分鐘內可選
  PICKUP_MIN_MINUTES: 15,
  PICKUP_MAX_MINUTES: 120,
};
