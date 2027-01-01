// Language switch for every page.
// To edit the Chinese copy, change the right-hand side of a line below.
// The left-hand side must match the English text on the page exactly.
(() => {
  'use strict';

  const zh = {
    // Homepage
    'RESEARCH': '研究',
    'WORKS & PROTOTYPES': '作品與原型',
    'CONTACT': '聯絡',
    'ABOUT': '關於',
    'INDUSTRIAL DESIGN / INTERACTIVE TECHNOLOGY': '工業設計 / 互動科技',
    'Be present in everything you do.': '專注於每一個當下。',
    'Form, technology, and human experience — in motion.': '讓造型、科技與人的體驗，一起流動。',
    'EXPLORE MY WORK ↗': '瀏覽作品 ↗',
    'DRAG TO ORBIT · CLICK FOR SHOCKWAVE': '拖曳旋轉 · 點擊產生震波',
    'SWIPE SIDEWAYS TO ORBIT · TAP FOR SHOCKWAVE': '左右滑動旋轉 · 點一下產生震波',
    'SCROLL TO EXPLORE ↓': '向下捲動 ↓',
    'Selected research': '精選研究',
    'Mindfulness Pad system overview · Fig. 1': 'Mindfulness Pad 系統概覽 · 圖 1',
    'A classroom prototype that uses a pressure-sensing mat and a vibration cue to make habitual phone pickups more noticeable.': '一款課堂用原型，透過壓力感測墊與震動提示，讓學生更容易察覺自己習慣性拿起手機的動作。',
    'VIEW RESEARCH': '查看研究',
    'Mechanical design': '機構設計',
    'Software design': '軟體設計',
    'RotorConfig screen with a 3D drone, part settings and performance estimates.': 'RotorConfig 畫面：3D 無人機、零件設定與性能估算。',
    'RotorConfig test flight through a course of rings.': 'RotorConfig 試飛畫面：無人機穿越一連串的圈。',
    'Interactive drone build website': '互動式無人機配置網站',
    'Choose the motors, propellers and battery in 3D, check the estimated thrust and flight time, then fly the drone in the browser.': '在 3D 畫面中選擇馬達、螺旋槳和電池，查看推力與續航估算，再直接用瀏覽器試飛。',
    'OPEN THE WEBSITE': '開啟網站',
    'VIEW PROJECT': '查看專案',
    'Next: RotorConfig': '下一件：RotorConfig',
    'Self-initiated project': '自發專案',
    'Made with': '製作方式',
    'AI collaboration: started with Gemini, completed with Claude and Codex': '與 AI 協作：一開始用 Gemini，後來用 Claude 和 Codex 完成',
    'RotorConfig showing five failed checks, with the affected drone parts marked in red.': 'RotorConfig 顯示五項檢查不通過，有問題的零件標成紅色。',
    'The same drone with a 6S battery: five checks fail': '同一台無人機換上 6S 電池後，五項檢查不通過',
    'Why I made it': '為什麼做這個網站',
    'I wanted to build my own drone, but had no experience or background in it. The parts are expensive, and a wrong connection can easily burn them out. So I made a website to simulate the build first.': '我原本想自己組一台無人機，但沒有相關經驗和背景。零件很貴，接錯又很容易炸機，所以先做了這個網站來模擬。',
    'Find problems before buying': '買零件前先找出問題',
    'Enter the part specifications and RotorConfig checks whether they work together. It marks risky parts in red and explains what to change.': '輸入零件參數，RotorConfig 就會檢查這套配置可不可行，把有風險的零件標成紅色，並說明該怎麼改。',
    'Test flight in the browser': '在瀏覽器裡試飛',
    'Fly the build': '用這套配置試飛',
    'The test flight uses the estimated thrust, voltage drop and power use of the chosen parts, so each build flies differently.': '試飛會套用所選零件的推力、壓降和耗電估算，所以每套配置飛起來都不一樣。',
    'What it cannot prove': '它無法保證的事',
    'First page of the PDF manual, with two drone views and the parts list.': 'PDF 手冊第一頁，有兩張無人機視圖和零件清單。',
    'Second page of the PDF manual, with performance estimates and seven build checks.': 'PDF 手冊第二頁，有性能估算和七項配置檢查。',
    'The PDF made for the 5” Freestyle build': '5 吋 Freestyle 配置產生的 PDF',
    'Take the build with you as a PDF': '把配置存成 PDF 手冊',
    'One click turns the current settings into a two-page build manual, ready to use when buying parts or assembling the drone.': '按一下就能把目前的配置做成兩頁的組裝手冊，買零件或組裝時可以直接對照。',
    'What the manual includes': '手冊裡有什麼',
    'A close-up and a top view of the current build': '目前配置的機頭特寫和俯視圖',
    'Frame size, propellers, motors and battery': '機架尺寸、螺旋槳、馬達和電池規格',
    'Estimated current, thrust and flight time': '電流、推力和續航估算',
    'The result of all seven checks': '七項檢查的結果',
    'Reminders to go through before assembly': '組裝前的確認事項',
    'Concept, feature planning, design direction and testing; first drone models in SolidWorks': '發想、功能規劃、設計方向與測試，並用 SolidWorks 建立最初的無人機模型',
    'Battery voltage sag': '電池壓降',
    'How far the voltage drops under load': '大負載時電壓會掉多少',
    'Motor speed': '馬達轉速',
    'Whether the blade tips would spin too fast': '槳尖速度會不會過快',
    'Propeller and KV match': '螺旋槳與 KV 搭配',
    'Whether the propeller overloads the motor': '螺旋槳會不會讓馬達過載',
    'ESC capacity': '電調容量',
    'Whether the speed controller can carry the motor current': '電調撐不撐得住馬達電流',
    'Flight controller voltage': '飛控電壓',
    'Whether the battery exceeds the controller’s limit': '電池電壓有沒有超過飛控上限',
    'Battery discharge': '電池放電能力',
    'Whether the battery can supply every motor at once': '電池能不能同時供應所有馬達',
    'Thrust-to-weight ratio': '推重比',
    'Whether the drone has enough thrust for its weight': '推力夠不夠帶動全機重量',
    '5-inch Freestyle drone with an orange camera mount.': '5 吋 Freestyle 無人機，橘色相機座。',
    '5” Freestyle': '5 吋 Freestyle',
    'All-round build with an adjustable arm length': '全能型，可調整機臂長度',
    '5-inch Race drone with yellow-green parts.': '5 吋 Race 無人機，黃綠色零件。',
    '5” Race': '5 吋 Race',
    'Stretched X frame with a low body': '拉長的 X 形機架，低機身',
    '7-inch Long Range drone with a blue camera mount.': '7 吋 Long Range 無人機，藍色相機座。',
    '7” Long Range': '7 吋 Long Range',
    'Front and rear arms of different lengths, with GPS': '前後機臂長度不同，配有 GPS',
    '3.5-inch Tiny drone with pink parts.': '3.5 吋 Tiny 無人機，粉紅色零件。',
    '3.5” Tiny': '3.5 吋 Tiny',
    'One-piece base plate for small spaces': '一體式底板，適合小空間',
    '10-inch hexacopter with purple parts and a gimbal camera.': '10 吋六軸無人機，紫色零件與雲台相機。',
    '10” Hexacopter': '10 吋六軸',
    'Mission drone with a gimbal camera and retractable legs': '任務型，配有雲台相機和可收式腳架',
    '15-inch hexacopter with a large battery and a gimbal camera.': '15 吋六軸無人機，大容量電池與雲台相機。',
    '15” Hexacopter': '15 吋六軸',
    'Larger mission drone on a 12S battery': '較大的任務型，使用 12S 電池',
    'Ring time trial': '穿圈計時賽',
    'Fly through 12 rings in order': '依序穿過 12 個圈',
    'Trick challenge': '花式挑戰',
    'Link flips and gaps in 90 seconds': '90 秒內連續翻滾、穿縫',
    'Long delivery': '遠航送達',
    'Land at a distant station, then fly back': '降落在遠處站點，再飛回起點',
    'Indoor run': '室內穿梭',
    'Thread through three rooms without GPS': '在沒有 GPS 的三個房間穿梭',
    'Paint the floor': '墨水塗地',
    'Fly low to colour the ground in 60 seconds': '60 秒內低空飛行塗滿地面',
    'Free flight': '自由試飛',
    'Explore an open world by day, dusk or night': '在開放世界自由飛行，可選白天、黃昏或夜晚',
    'Checked against bench tests': '用台架測試校準',
    'Quadcopter thrust and current are calibrated with three published full-throttle motor tests. The model matches them to within 4%.': '四軸的推力和電流用三組公開的馬達滿油門測試校準，估算結果和測試值相差 4% 以內。',
    'Real parts': '真實零件',
    'Users can choose from 16 real motors. Each one changes the calculation and the 3D model, including its size and mounting holes.': '可以選擇 16 款真實馬達。換馬達時，計算結果和 3D 模型都會改變，包括外徑、高度和孔距。',
    'Save and compare': '儲存與比較',
    'Each drone keeps its own settings. Builds can be saved and compared with each other.': '每台無人機會各自記住調整，配置可以儲存，也能互相比較。',
    'October 2026': '2026 年 10 月',
    'Chose a bold look for drone hobbyists and replaced the unrealistic drone with models I built in SolidWorks.': '決定走玩家風格，並把不夠真實的無人機換成我用 SolidWorks 建的模型。',
    'November 2026': '2026 年 11 月',
    'Made the controls more direct and reworked the lighting and materials through repeated versions.': '讓操作更直覺，並反覆改版調整光影和材質。',
    '25–26 December': '12 月 25–26 日',
    'Rebuilt the four drones to look like real self-built ones, then added real motors.': '把四台無人機重做成真正自組機的樣子，再加入真實馬達。',
    '27–28 December': '12 月 27–28 日',
    'Added the test flight, because people who finish a build will want to fly it.': '加入試飛，因為玩家組完無人機後一定會想飛飛看。',
    '29–31 December': '12 月 29–31 日',
    'Added two hexacopters for mission use, with support for batteries up to 12S.': '加入兩台任務型六軸，電池支援到 12S。',
    'Seven checks for every build': '每套配置檢查七件事',
    'Propeller clearance is checked separately, using the frame dimensions.': '螺旋槳之間的間距會依機架尺寸另外檢查。',
    'Six drones to start from': '六台可以直接開始調整的無人機',
    'How the estimates work': '估算是怎麼來的',
    'Beginner or manual': '新手或手動',
    'Beginner mode keeps the drone level and holds its height. Manual mode leaves tilt and throttle to the pilot. Both work with a keyboard or on-screen sticks.': '新手模式會自動保持平穩和高度，手動模式要自己控制傾斜和油門。電腦用鍵盤，手機用畫面上的搖桿。',
    'Six ways to fly': '六種試飛方式',
    'An earlier RotorConfig screen with a dark blue layout and a simpler drone.': 'RotorConfig 早期畫面：深藍色版面與較簡單的無人機。',
    'Saved version from 24 December 2026, before the redesign': '2026 年 12 月 24 日的存檔版本，改版之前',
    'How it developed': '製作過程',
    'The results are estimates based on part specifications. They have not been verified on a real drone, and wiring still needs to be checked by hand.': '結果是依零件參數估算，還沒有用實機驗證，接線仍然要自己檢查。',
    'The next generation of KTG: a thermal imaging gimbal in a clear enclosure, with ±75° pan and ±45° tilt.': 'KTG 的新一代設計：置於玻璃罩內的熱像雲台，可水平轉動 ±75°、俯仰 ±45°。',
    'Two-axis thermal imaging gimbal with ±75° pan and ±35° tilt.': '雙軸熱像雲台，可水平轉動 ±75°、俯仰 ±35°。',
    'Gimbal mechanism design with four lenses to compare, including thermal.': '雲台機構設計，可比較包含熱像在內的四種鏡頭。',
    'Picking up the phone triggers a vibration cue': '拿起手機，就會觸發震動提示',
    '±75° pan and ±35° tilt.': '可水平轉動 ±75°、俯仰 ±35°。',
    'Housed in a clear enclosure, with ±75° pan and ±45° tilt.': '置於玻璃罩內，可水平轉動 ±75°、俯仰 ±45°。',
    'Four lenses to compare, including thermal.': '可比較四種鏡頭，包含熱像鏡頭。',
    'EXPLORE IN 3D': '觀看 3D 模型',
    'About': '關於',
    'Industrial design master’s student focused on mechanisms and interactive products.': '工業設計碩士生，專注於機構與互動產品設計。',
    'Education': '學歷',
    'Master’s in Industrial Design (second year), National Yunlin University of Science and Technology': '國立雲林科技大學工業設計系，碩士二年級',
    'Experience': '經歷',
    'Skills': '專長',
    'Mechanism design': '機構設計',
    '3D simulation': '3D 模擬',
    '2D engineering drawings': '平面出圖',
    '3D rendering': '3D 渲染',
    '3D-printed prototypes': '3D 列印打樣',
    'Interactive product design': '互動產品設計',
    'Mechatronic integration': '機電整合',
    'Human factors': '人因工程',
    'Industrial design and interactive technology by Chih Hsien Kuang.': '匡智顯的工業設計與互動科技作品。',
    'Contact': '聯絡',
    // Image descriptions and screen-reader labels
    'Main navigation': '主要導覽',
    'Interactive chrome filament sculpture': '可互動的金屬絲線雕塑',
    '3D chrome filaments. Drag to rotate, or click or tap to send a blue shockwave.': '3D 金屬絲線。拖曳可旋轉，點擊可產生藍色震波。',
    'MINDFULNESS. ALWAYS. Press Enter or Space to turn the headline into a rotating ring.': 'MINDFULNESS. ALWAYS. 按 Enter 或空白鍵，標題會變成旋轉的字環。',
    'The sensing mat detects when a student picks up the phone, prompting a vibration from the phone-mounted module.': '感測墊偵測到學生拿起手機後，手機背面的模組會發出震動。',
    'Front-left isometric view of the KTG PRO thermal imaging gimbal inside its clear enclosure.': 'KTG PRO 熱像雲台置於玻璃罩內的左前方等角視圖。',
    'Front-left isometric view of the KTG thermal imaging gimbal and its blue bracket.': 'KTG 熱像雲台與藍色支架的左前方等角視圖。',
    'Close-up of the KTG blue bracket, steel screws and camera mount.': 'KTG 藍色支架、鋼製螺絲與鏡頭座的特寫。',
    'From assembly drawing to finished gimbal': '從組裝圖到完成品',
    'I worked on KTG PRO from the mechanism and drawings through to assembly. On the scale, the gimbal weighs 245.2 g with its lens cap on and without the enclosure.': 'KTG PRO 從機構設計、出圖到組裝，我都有參與。實際秤重為 245.2 g，含鏡頭蓋、不含玻璃罩。',
    'Assembled KTG PRO gimbal on a workbench, without its clear enclosure.': '工作桌上的 KTG PRO 組裝成品，尚未裝上玻璃罩。',
    'KTG PRO held beside its printed exploded assembly drawing.': '手持 KTG PRO，後方是列印出來的爆炸組裝圖。',
    'One finished KTG PRO beside four partly assembled units.': '一台完成的 KTG PRO，旁邊是四組組裝中的半成品。',
    'KTG PRO held in one hand, showing its thermal lens and wiring.': '單手拿著 KTG PRO，可見熱像鏡頭與走線。',
    'KTG PRO on a digital scale that reads 245.2 grams.': '放在電子秤上的 KTG PRO，顯示 245.2 公克。',
    'Assembly drawing and built gimbal': '組裝圖與實體',
    'Several units in assembly': '多組同時組裝',
    '245.2 g on the scale': '秤重 245.2 g',
    'KTG PRO from the lower left inside its clear enclosure, showing the lens, blue bracket and arm.': '從左下方看玻璃罩內的 KTG PRO，可見鏡頭、藍色支架與搖臂。',
    'ISR from the front left, showing the five lenses in its spherical housing.': '從左前方看 ISR，可見球形機身上的五顆鏡頭。',
    'From 3D model to assembled gimbal': '從 3D 模型到組裝完成',
    'I worked on KTG from the mechanism and drawings through to assembly. These photos show the parts, wiring and mounting bracket coming together.': 'KTG 從機構設計、出圖到組裝，我都有參與。這些照片記錄了零件、走線與安裝架組裝起來的過程。',
    'Assembled KTG gimbal standing on a workbench.': '站立在工作桌上的 KTG 組裝成品。',
    'KTG during assembly, before the upper housing and right arm are fitted.': '組裝中的 KTG，尚未裝上上方外殼與右側搖臂。',
    'Close-up of the KTG wiring and connector beside the tilt motor.': 'KTG 俯仰馬達旁的走線與接頭特寫。',
    'KTG held in one hand, showing its thermal lens and metal counterweight.': '單手拿著 KTG，可見熱像鏡頭與金屬配重。',
    'KTG fixed to a metal test stand with its mounting bracket.': '以安裝架固定在金屬架上的 KTG。',
    'Assembled gimbal': '組裝完成的雲台',
    'Before the upper housing': '裝上外殼之前',
    'Wiring and connector': '走線與接頭',
    'Size in the hand': '拿在手上的大小',
    'On its mounting bracket': '裝上安裝架',
    'KTG from the front right, showing the camera, blue bracket, tilt joint and arm.': '從右前方看 KTG，可見鏡頭、藍色支架、俯仰關節與搖臂。',
    'Close-up of the KTG PRO thermal lens behind its clear enclosure.': '隔著玻璃罩的 KTG PRO 熱像鏡頭特寫。',
    'Close-up of three coated lenses in the ISR housing.': 'ISR 機身上三顆鍍膜鏡頭的特寫。',
    'Front-left isometric view of the ISR gimbal.': 'ISR 雲台的左前方等角視圖。',

    // Homepage image descriptions and labels

    // Project pages
    '← SELECTED WORK': '← 精選作品',
    'Two-axis thermal imaging gimbal': '雙軸熱像雲台',
    'Next-generation thermal imaging gimbal': '新一代熱像雲台',
    'Gimbal mechanism design': '雲台機構設計',
    'Next: KTG': '下一件：KTG',
    'Next: KTG PRO': '下一件：KTG PRO',
    'Next: ISR': '下一件：ISR',
    'AIM CAMERA': '鏡頭瞄準',
    'ORBIT MODEL': '旋轉模型',
    'EXPLODED VIEW': '爆炸圖',
    'Z · PAN': 'Z 軸 · 水平',
    'X · TILT': 'X 軸 · 俯仰',
    'Two axes of motion': '雙軸運動',
    'The Z axis pans up to 75° in either direction. The X axis tilts up or down by up to 35°. The upper housing stays fixed while the thermal imaging camera and its supports move.': 'Z 軸可向左右各轉動 75°，X 軸可上下各俯仰 35°。熱像鏡頭與支架轉動時，上方外殼保持固定。',
    'Materials and finishes': '材質與表面處理',
    'Matte black anodized aluminum and satin stainless steel frame a deep green circuit board with ivory plastic connector housings. The blue PCB bracket supports the thermal imaging module assembly.': '霧黑陽極處理鋁件與緞面不鏽鋼，襯托深綠色電路板與象牙白塑膠連接器。藍色 PCB 支架用來固定熱像模組。',
    'KTG PRO is the next generation of KTG and uses the same thermal imaging camera. Within the clear enclosure, the matte black anodized gimbal pans ±75° on the Z axis and tilts ±45° on the X axis.': 'KTG PRO 是 KTG 的新一代設計，採用相同的熱像鏡頭。霧黑陽極處理的雲台置於玻璃罩內，Z 軸可水平轉動 ±75°，X 軸可俯仰 ±45°。',
    'Enable JavaScript to rotate the model.': '請啟用 JavaScript 以旋轉模型。',

    // 3D viewer messages
    'Loading 3D model…': '正在載入 3D 模型…',
    'LOADING 3D MODEL…': '正在載入 3D 模型…',
    'POINTER TRACKING': '跟隨游標',
    'Pointer tracking': '跟隨游標',
    'MODEL ORBIT': '模型旋轉',
    'Model orbit': '模型旋轉',
    'Exploded view': '爆炸圖',
    'Separating assembly': '正在分解',
    'Reassembling': '正在組合',
    '3D preview unavailable': '無法顯示 3D 預覽',
    '3D preview unavailable · Still view shown': '無法顯示 3D 預覽 · 目前為靜態圖',
    '3D PREVIEW UNAVAILABLE · STILL VIEW SHOWN': '無法顯示 3D 預覽 · 目前為靜態圖',
    'The still view shows the KTG gimbal.': '靜態圖為 KTG 雲台。',
    'The still image shows the assembled gimbal.': '靜態圖為組裝完成的雲台。',
    'Move your pointer or tap near the viewport edges to reach the gimbal’s limits. Use the arrow keys to adjust the aim or Home to center it.': '將游標移到或點一下畫面邊緣，可讓雲台轉到極限角度。用方向鍵調整方向，按 Home 回到中央。',
    'Drag or use the arrow keys to rotate the exploded assembly. Select Exploded View again to reassemble.': '拖曳或用方向鍵旋轉分解後的零件。再按一次「爆炸圖」即可組合。',
    'Drag to rotate the model view. Use the arrow keys to orbit or Home for the front view.': '拖曳可旋轉模型。用方向鍵旋轉，按 Home 回到正面。',
    'Move the pointer or tap to aim. Use the arrow keys to move or Home to center the camera.': '移動游標或點一下畫面來瞄準。用方向鍵移動，按 Home 讓鏡頭回到中央。',
    'Drag to orbit the separated parts. Select Exploded View again to reassemble.': '拖曳可旋轉分解後的零件。再按一次「爆炸圖」即可組合。',
    'Drag or use the arrow keys to orbit. Select Exploded View to separate the parts.': '拖曳或用方向鍵旋轉。按「爆炸圖」可分解零件。',
    'Move your pointer or tap to aim. Use the arrow keys to move or Home to center.': '移動游標或點一下畫面來瞄準。用方向鍵移動，按 Home 回到中央。',
    'Choose a lens icon to inspect it. Drag or use the arrow keys to rotate. Press Home for the isometric view.': '選擇鏡頭圖示即可近看該鏡頭。拖曳或用方向鍵旋轉，按 Home 回到等角視圖。',

    'TAP TO AIM': '點一下瞄準',
    'Tap to aim': '點一下瞄準',
    'Tap the model to aim the camera. Tap near an edge to reach its limits.': '點一下模型畫面，鏡頭就會轉向該處。點靠近邊緣的位置，可轉到極限角度。',
    'Drag to rotate the model.': '拖曳可旋轉模型。',
    'Drag to rotate the model. Select Exploded View to separate the parts.': '拖曳可旋轉模型。按「爆炸圖」可分解零件。',
    'Tap a lens icon to inspect it. Drag to rotate the model.': '點選鏡頭圖示即可近看該鏡頭。拖曳可旋轉模型。',
    'Rendered close-up': '渲染特寫',
    'Inside the clear enclosure': '玻璃罩內的雲台',
    'Multi-role spherical gimbal': '多功能球形雲台',
    'Switches lenses for tracking and reconnaissance by drone or uncrewed boat.': '切換不同鏡頭，裝在無人機或無人船上追蹤與偵查。',
    'An extra-flat Z-axis housing': '特別扁平的 Z 軸外殼',
    'The housing for the Z-axis circuit board is exceptionally flat. Light and compact, it fits closely against the glass enclosure and sits at its center. The flat shape reduces weight, keeps the view clear and makes the most of the limited space inside the glass.': 'Z 軸電路板的外殼特別扁平，輕巧地貼合玻璃罩，並位於玻璃罩的正中心。做得扁平，是為了減少重量、避免遮擋視野，並配合玻璃罩內有限的空間。',
    'One gimbal, different missions': '一具雲台，因應不同任務',
    'ISR is a multi-role spherical gimbal that switches between its lenses and thermal imager to suit each mission. It can be mounted on drones and uncrewed boats for tracking and reconnaissance.': 'ISR 是多功能球形雲台，可配合不同任務切換鏡頭與熱顯像儀，並可裝在無人機及無人船上進行追蹤和偵查。',
    'My role': '我負責的部分',
    'Mechanism design, exterior design, engineering drawings and assembly': '機構設計、外觀設計、出圖與組裝',
    'Background': '專案背景',
    'Two-month internship at AVIX Technology Inc.': '田屋科技（AVIX）實習，為期兩個月',
    'Assisted with mechanism design': '協助機構設計',
    'Two-month internship at AVIX Technology Inc., on a project for an overseas client': '田屋科技（AVIX）實習，為期兩個月，參與外國公司的專案',
    'Five lenses, one housing': '一個機身，五顆鏡頭',
    'The ISR housing holds five lenses, including a telephoto lens, a thermal lens and two CT11 lenses, at 35 mm and 13.4 mm.': 'ISR 機身內裝有五顆鏡頭，包含長焦鏡頭、熱像鏡頭，以及 35 mm 與 13.4 mm 兩顆 CT11 鏡頭。',

    // ISR lens preview
    'Tele': '長焦',
    'Thermal': '熱像',
    'Lens preview': '鏡頭預覽',
    'CEO Tele': 'CEO 長焦',
    'CEO Thermal': 'CEO 熱像',
    'CEO Thermal 40D': 'CEO 熱像 40D',
    'CEO TELE · LENS INSPECTION': 'CEO 長焦 · 鏡頭近看',
    'CEO THERMAL 40D · LENS INSPECTION': 'CEO 熱像 40D · 鏡頭近看',
    'CT11 · 35 MM · LENS INSPECTION': 'CT11 · 35 mm · 鏡頭近看',
    'CT11 · 13.4 MM · LENS INSPECTION': 'CT11 · 13.4 mm · 鏡頭近看',
    'The tightest crop brings the kingfisher’s eye and feather detail closer.': '取景範圍最窄，翠鳥的眼睛與羽毛細節看得更近。',
    'A false-color treatment of the photograph illustrates how the bird could stand out from cooler surroundings.': '以假色處理照片，示意鳥的身影如何從較冷的環境中凸顯出來。',
    'The longer focal length shows a narrower part of the same scene.': '焦距較長，只看到同一場景中較窄的範圍。',
    'The shorter focal length shows more of the surroundings.': '焦距較短，可看到更多周圍環境。',
    'TELEPHOTO ILLUSTRATION': '長焦示意圖',
    'THERMAL ILLUSTRATION': '熱像示意圖',
    '35 MM · NARROWER VIEW': '35 mm · 較窄視野',
    '13.4 MM · WIDER VIEW': '13.4 mm · 較廣視野',
    'COMPARE 13.4 MM AND 35 MM': '比較 13.4 mm 與 35 mm',
    'COOL': '冷',
    'WARM': '暖',
    'Illustrative framing from a fixed viewpoint with equal sensor sizes.': '此為示意取景，假設視點固定、感測器尺寸相同。',
    'Simulated thermal palette applied to a wildlife photograph. No measured temperatures.': '在野生動物照片上套用模擬的熱像色盤，並非實際測得的溫度。',
    'Illustrative crop.': '此為示意裁切。',
    'The kingfisher photograph could not be loaded.': '無法載入翠鳥照片。',
    'Kingfisher photo by': '翠鳥照片：',
    '· Cropped and recolored for demonstration': '· 為示範而裁切並重新上色',
    'TELEPHOTO ILLUSTRATION. A kingfisher perched on a branch.': '長焦示意圖。一隻停在樹枝上的翠鳥。',
    'THERMAL ILLUSTRATION. A kingfisher perched on a branch.': '熱像示意圖。一隻停在樹枝上的翠鳥。',
    '35 MM · NARROWER VIEW. A kingfisher perched on a branch.': '35 mm，較窄視野。一隻停在樹枝上的翠鳥。',
    '13.4 MM · WIDER VIEW. A kingfisher perched on a branch.': '13.4 mm，較廣視野。一隻停在樹枝上的翠鳥。',

    // Project page screen-reader labels
    'Next project': '下一件作品',
    'Interaction mode': '互動模式',
    'Interactive KTG gimbal': '可互動的 KTG 雲台',
    'Interactive KTG PRO gimbal': '可互動的 KTG PRO 雲台',
    'Interactive ISR gimbal': '可互動的 ISR 雲台',
    'Gimbal angle': '雲台角度',
    'Gimbal angles': '雲台角度',
    'Preset model views': '預設視角',
    'Isometric view': '等角視圖',
    'Top view': '上視圖',
    'Front view': '前視圖',
    'Right view': '右視圖',
    'Select a lens': '選擇鏡頭',
    'CT11 35 mm, narrower view': 'CT11 35 mm，較窄視野',
    'CT11 35 mm · Narrower view': 'CT11 35 mm · 較窄視野',
    'CT11 13.4 mm, wider view': 'CT11 13.4 mm，較廣視野',
    'CT11 13.4 mm · Wider view': 'CT11 13.4 mm · 較廣視野',
    'Front-right isometric view of the matte black KTG PRO thermal imaging gimbal inside its clear enclosure.': '霧黑色 KTG PRO 熱像雲台置於玻璃罩內的右前方等角視圖。',

    // Research page
    '← SELECTED RESEARCH': '← 精選研究',
    'IEEE GCCE 2026 · CONFERENCE PAPER': 'IEEE GCCE 2026 · 研討會論文',
    'Can a vibration at the moment of pickup make a student notice why they reached for their phone?': '拿起手機那一刻的震動，能不能讓學生意識到自己為什麼伸手拿手機？',
    'Chih-Hsien Kuang · Kao-Hua Liu': 'Chih-Hsien Kuang（匡智顯）· Kao-Hua Liu',
    'On this page': '本頁內容',
    'Design rationale': '設計理念',
    'Interaction': '互動流程',
    'Hardware': '硬體',
    'Haptic cue': '觸覺提示',
    'Evaluation': '評估',
    'System overview · Fig. 1': '系統概覽 · 圖 1',
    'Open full-size figure ↗': '開啟原尺寸圖 ↗',
    'In a university classroom, a student may reach for their phone out of habit or because they expect a reply. The design leaves the phone available for intentional use and adds a tactile cue while the student is holding it.': '在大學課堂上，學生可能出於習慣，或因為在等回覆而拿起手機。這個設計不阻止學生有目的地使用手機，而是在學生拿著手機時加入觸覺提示。',
    'Interrupt the habitual pickup': '打斷習慣性的拿取',
    'The mat detects the physical act of lifting the phone. A vibration at the grip gives the student a moment to decide whether to continue using it or put it back.': '感測墊會偵測手機被拿起的動作。握持處的震動讓學生有片刻時間，決定要繼續使用還是放回去。',
    'Change when notifications arrive': '改變通知送達的時機',
    'Classroom mode holds incoming notifications and releases them together at the end of the session. The design aims to reduce the urge to keep checking for the next notification.': '課堂模式會先保留收到的通知，結束後再一次送出。目的是減少不斷查看下一則通知的衝動。',
    'From placement to pickup': '從放下到拿起',
    'Place the phone': '放下手機',
    'An NFC tag on the mat activates an Android automation profile. It mutes the ringer, dims the screen, queues notifications, and enables logging of placement and pickup times.': '感測墊上的 NFC 標籤會啟動 Android 自動化設定：關閉鈴聲、調暗螢幕、暫存通知，並開始記錄放下與拿起的時間。',
    'Detect a pickup': '偵測拿起',
    'The mat compares pressure readings with the baseline taken at placement. It waits for the drop to persist for 500 ms before broadcasting the pickup over Bluetooth Low Energy (BLE).': '感測墊會將壓力讀數與放下時的基準值比較。壓力下降持續 500 毫秒後，才透過低功耗藍牙（BLE）廣播「已拿起」的訊號。',
    'Deliver the cue': '送出提示',
    'The module on the back of the phone receives the pickup signal and vibrates. The confirmation window places the cue after the phone is already in the student\'s hand, plus the time needed for wireless communication.': '手機背面的模組收到訊號後開始震動。由於需要確認時間與無線傳輸時間，提示會在手機已經拿在手上時才出現。',
    'End the session': '結束課堂模式',
    'If the phone stays off the mat and out of BLE range for over 30 seconds, the automation ends classroom mode and releases the queued notifications together.': '若手機離開感測墊並超出 BLE 範圍超過 30 秒，自動化程序會結束課堂模式，並一次送出暫存的通知。',
    'Hardware design': '硬體設計',
    'The sensing mat detects phone placement and pickup. A separate module delivers the cue at the student\'s grip, while an Android automation profile manages classroom mode.': '感測墊負責偵測手機的放下與拿起，另一個模組在學生握持處送出提示，Android 自動化設定則負責管理課堂模式。',
    'Three-layer sensing mat': '三層式感測墊',
    'A protective contact surface covers the sensing electronics and NFC tag. A supporting base holds the assembly in place and keeps the sensing surface stable as the phone is set down and lifted.': '表層保護底下的感測電子元件與 NFC 標籤。底座固定整個組件，讓感測面在放下與拿起手機時保持穩定。',
    'Sensing mat layers · Fig. 3': '感測墊分層 · 圖 3',
    '20 × 20 cm prototype': '20 × 20 公分原型',
    'The smaller prototype uses four FSR402 force-sensitive resistors and an Arduino Nano ESP32. The sensors report changes in load through voltage-divider circuits.': '較小的原型使用四個 FSR402 力敏電阻與一片 Arduino Nano ESP32。感測器透過分壓電路回報負載變化。',
    'The software uses the baseline captured when the phone is placed to account for variation in sensor readings. The pickup threshold still needs to be calibrated experimentally.': '軟體以手機放下時取得的基準值，來因應感測器讀數的差異。判定拿起的門檻值仍需透過實驗校正。',
    '20 × 20 cm prototype wiring · Fig. 4': '20 × 20 公分原型接線 · 圖 4',
    'Phone-mounted haptic module': '手機背面的觸覺模組',
    'A Seeed XIAO ESP32C3 listens for the mat\'s pickup signal and drives an ERM 1027 coin motor. A 3.7 V, 150 mAh battery powers the module.': 'Seeed XIAO ESP32C3 負責接收感測墊的拿起訊號，並驅動 ERM 1027 硬幣型震動馬達。模組由 3.7 V、150 mAh 電池供電。',
    'The module attaches near the natural grip so the vibration travels through the phone case into the palm and fingers. It scans for BLE signals at intervals to conserve power.': '模組貼在自然握持的位置附近，讓震動透過手機殼傳到手掌與手指。它會間歇掃描 BLE 訊號以節省電力。',
    'Haptic module wiring · Fig. 5 detail': '觸覺模組接線 · 圖 5 局部',
    'Why three short pulses and one long?': '為什麼是三短一長？',
    'The cue lasts 1.8 seconds. It begins with three 150 ms pulses and ends with one 950 ms pulse. The changing rhythm is intended to feel distinct from a familiar single notification vibration.': '提示全長 1.8 秒，先是三次 150 毫秒的短震，最後是一次 950 毫秒的長震。節奏變化是為了與常見的單次通知震動有所區別。',
    'The diagram shows the timing of the cue after it starts. The 500 ms pickup confirmation window happens before that sequence.': '圖中顯示的是提示開始之後的時序。500 毫秒的拿起確認時間發生在這段震動之前。',
    'Vibration timing · Fig. 6': '震動時序 · 圖 6',
    'What remains to be tested': '仍待驗證的部分',
    'The conference paper describes the prototype and its evaluation plan. It reports no empirical results on cue perception or changes in student behavior.': '這篇研討會論文說明原型與評估計畫，尚未提出關於提示感受或學生行為改變的實證結果。',
    'System reliability': '系統可靠度',
    'Measure pickup detection accuracy, false triggers from other objects, wireless delay, and battery life. The module targets 8–10 hours per charge.': '測量拿起偵測的準確度、其他物品造成的誤觸發、無線延遲與電池續航。模組的目標是每次充電可用 8–10 小時。',
    'Disruption in class': '對課堂的干擾',
    'Measure how clearly the holder feels the cue and whether nearby students can hear it.': '測量持有者能多清楚地感受到提示，以及附近的學生是否聽得到。',
    'Ease of use': '易用性',
    'Assess the comfort of gripping a phone with the module attached and the effort required to set up classroom mode.': '評估裝上模組後握持手機的舒適度，以及設定課堂模式的麻煩程度。',
    'Behavior over time': '長期行為',
    'Check whether students notice habitual pickups, how they respond to delayed notifications, and whether repeated exposure makes the cue less noticeable.': '觀察學生是否察覺習慣性的拿取、對延遲通知有何反應，以及反覆接觸後提示是否變得較不明顯。',
    'Phone automation currently relies on MacroDroid for Android. The paper does not describe an iOS implementation.': '目前手機端的自動化仰賴 Android 的 MacroDroid。論文未說明 iOS 的實作方式。',
    'Publication': '發表',

    // Research image descriptions and links
    'A phone rests on a sensing mat in classroom mode. When the student picks it up, the mat signals the phone-mounted module, which vibrates in the student\'s hand.': '手機放在感測墊上並處於課堂模式。學生拿起手機時，感測墊會通知手機背面的模組，模組便在學生手中震動。',
    'Exploded view of the sensing mat showing its top cover, middle sensor and electronics layer, and supporting base.': '感測墊的分解圖，包含上蓋、中間的感測與電子元件層，以及底座。',
    'Wiring layout of the 20 by 20 centimeter sensing mat, with four FSR402 sensors, a controller, and an inset showing the resistor connections.': '20 × 20 公分感測墊的接線配置，包含四個 FSR402 感測器、控制器，以及電阻接法的放大圖。',
    'Haptic module circuit diagram connecting the battery, Seeed XIAO ESP32C3, and 1027 coin vibration motor.': '觸覺模組電路圖，連接電池、Seeed XIAO ESP32C3 與 1027 硬幣型震動馬達。',
    'Vibration timing diagram showing pulses at 0–150, 250–400, 500–650, and 850–1,800 milliseconds.': '震動時序圖，震動分別出現在 0–150、250–400、500–650 與 850–1,800 毫秒。',
    'Open system overview at full size (new tab)': '以原尺寸開啟系統概覽（新分頁）',
    'Open sensing mat layers at full size (new tab)': '以原尺寸開啟感測墊分層圖（新分頁）',
    'Open prototype wiring at full size (new tab)': '以原尺寸開啟原型接線圖（新分頁）',
    'Open haptic module wiring at full size (new tab)': '以原尺寸開啟觸覺模組接線圖（新分頁）',
    'Open vibration timing at full size (new tab)': '以原尺寸開啟震動時序圖（新分頁）',
  };

  const button = document.getElementById('langSwitch');
  const attributes = ['alt', 'aria-label', 'title'];
  // First match wins, so each Chinese phrase returns to one English phrase.
  const reverse = new Map();
  for (const [en, translated] of Object.entries(zh)) if (!reverse.has(translated)) reverse.set(translated, en);
  const originals = new WeakMap();
  let current = 'en';

  // Returns the value in the current language, or null when the text is not in the list.
  function translate(owner, slot, value) {
    const key = value.trim();
    if (!key) return null;
    const known = originals.get(owner)?.[slot];
    const en = Object.hasOwn(zh, key) ? key : known && zh[known] === key ? known : reverse.get(key);
    if (en === undefined) return null;
    originals.set(owner, { ...originals.get(owner), [slot]: en });
    return value.replace(key, () => current === 'zh' ? zh[en] : en);
  }
  function updateText(node) {
    if (node.parentElement?.closest('script, style, .lang-switch')) return;
    const next = translate(node, 'text', node.data);
    if (next !== null && next !== node.data) node.data = next;
  }
  function updateAttributes(element) {
    for (const name of attributes) {
      const value = element.getAttribute(name);
      if (value === null) continue;
      const next = translate(element, name, value);
      if (next !== null && next !== value) element.setAttribute(name, next);
    }
  }
  function updateTree(root) {
    if (root.nodeType === Node.TEXT_NODE) return updateText(root);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    updateAttributes(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.nodeType === Node.TEXT_NODE) updateText(node);
      else updateAttributes(node);
    }
  }

  function saved() {
    try { return localStorage.getItem('im-language') === 'zh' ? 'zh' : 'en'; } catch { return current; }
  }
  function show(lang) {
    current = lang;
    const chinese = lang === 'zh';
    document.documentElement.lang = chinese ? 'zh-Hant' : 'en';
    button.textContent = chinese ? 'English' : '中文';
    button.lang = chinese ? 'en' : 'zh-Hant';
    updateTree(document.body);
  }

  show(saved());
  button.hidden = false;
  button.addEventListener('click', () => {
    show(current === 'zh' ? 'en' : 'zh');
    try { localStorage.setItem('im-language', current); } catch {}
  });
  // The 3D viewers write their own messages, so translate those as they appear.
  new MutationObserver(changes => {
    for (const { type, target, addedNodes } of changes) {
      if (type === 'attributes') updateAttributes(target);
      else if (type === 'characterData') updateText(target);
      else addedNodes.forEach(updateTree);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes });
  // Keep the choice when returning with the Back button or switching tabs.
  const sync = () => { if (saved() !== current) show(saved()); };
  addEventListener('pageshow', sync);
  addEventListener('storage', sync);
})();
