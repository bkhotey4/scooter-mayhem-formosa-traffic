# 島嶼騎行

從主選單選「島嶼騎行」，或在 web-prototype 執行 npm run dev 後開啟 /tour.html。這是獨立自由騎乘模式，不會更動原遊戲的錢包、故事或車庫。離線起點使用專案內的台北東區資料。用 W、A、D、S、空白鍵、Q 控車，R 回車道，E 與附近的行人聊天。小地圖朝北，綠點為行人，紅點為車輛。

全台連線模式使用 22 個縣市起點或自訂座標。預設讀取瀏覽器附近的 OpenStreetMap Shortbread z14 向量圖磚，透過 HTTPS 網站或 localhost 執行。切換離島需選另一個起點。地形目前為平面，建物高度、商家、標線及車流為遊戲生成，高架與地下道不分層。此模式尚未移植原城市的任務、通緝與聯機。

地圖資料 © OpenStreetMap contributors，ODbL。使用標準瀏覽器快取及 Referer，不批次預載。部署前請確認 [OSM 向量圖磚政策](https://operations.osmfoundation.org/policies/vector/)。大量使用時將 VITE_TOUR_TILES 改為自有或有授權的 Shortbread XYZ 端點，網址包含 {z}、{x}、{y}。

停車後可使用 Google Maps URL 在外部分頁開啟街景。遊戲內建的 Google 檢視器需要啟用計費的 Maps JavaScript API 瀏覽器金鑰，地形取高使用 Elevation API。可在頁面暫時輸入，或由部署環境提供 VITE_GOOGLE_MAPS_API_KEY。瀏覽器金鑰對訪客可見，請限制允許的網站及 API，不要提交金鑰。Google 影像只在獨立檢視器顯示，不下載為遊戲素材。全景與 3D 建物的涵蓋視地點而定，離線試騎座標為概略定位。

測試使用 npm test。實機驗收可從台南出發，檢查附近路網，在路口停車查看街景後返回，再連續騎行越過圖磚邊界。網路異常時可按「重新連線」或改選離線試騎。
