# Minh họa giao diện QuizHub

Tạo mới ngày 13/12/2026 bằng công cụ imagegen tích hợp. Các ảnh WebP trong [src/assets/learning](../src/assets/learning/) được đóng gói cùng ứng dụng qua Vite. Trang chủ dùng academy.webp và fields.webp, còn trang đăng nhập, đăng ký và nhập mã dùng study.webp. Tên lĩnh vực, số môn và đề thi luôn lấy từ dữ liệu ứng dụng. Các ảnh chỉ dùng để trang trí.

- [academy.webp](../src/assets/learning/academy.webp) dùng cho trang chủ và trang khám phá. Giữ khoảng trống bên trái cho tiêu đề trên màn hình lớn.
- [fields.webp](../src/assets/learning/fields.webp) gồm bốn phần bằng nhau. CategoryGrid và catalog.css chọn minh họa theo icon_key. Danh mục chưa có minh họa riêng dùng hình học viện. Ảnh fields-more.webp của danh mục cũ đã ngừng dùng sau khi thu gọn còn ba lĩnh vực.
- [study.webp](../src/assets/learning/study.webp) dùng ở bên phải biểu mẫu hoặc thu gọn phía trên trên điện thoại.
- Phông Be Vietnam Pro được Vite đóng gói từ @fontsource/be-vietnam-pro, kèm [giấy phép OFL](../public/BeVietnamPro-LICENSE.txt).

## Prompt gốc

### academy.webp

Use case: illustration-story. Create a gorgeous cinematic panoramic illustration, aspect ratio 2.7:1 extra wide landscape (e.g. 2560x960), full bleed background art for a modern learning platform. No UI or text. Very specific asymmetrical composition: the ENTIRE LEFT 46% is open airy pale powder-blue luminous sky fading to near-white, a few soft white clouds at the very bottom. ALL of the visual storytelling takes place in the RIGHT half, centered at 72% of image width. The hero is an enormous beautifully detailed open book levitating horizontally among fluffy sunlit clouds, its large ivory pages fluttering, royal blue hardcover with thin gold detailing, a blue ribbon bookmark flowing down. On top of the open pages emerges an enchanting miniature landscape: a prestigious beautiful white university with a clock tower, elegant arches and azure blue steepled roofs, lush small green trees, waterfalls trailing from the pages into the clouds. Make the giant book distinctly visible from a slightly elevated frontal view, a striking iconic silhouette. A few small white origami paper airplanes soaring around the academy, a delicate curving trail of luminous magic and small gold star sparkles. Distant blue mountain peaks through the clouds. Azure sky stronger blue on right. Subject fully contained with clear space above tower tip and beneath book. Polished, intricate painterly animated film key art, crisp shapes, bright sunshine, saturated blue accents, dreamy atmospheric depth, uplifting and magical, crisp whites, fresh and playful yet sophisticated, not photorealistic. No people, no text, no letters, no logos, no frames, no UI graphics.

### fields.webp

Use case: stylized-concept. Single illustration atlas of four matching beautiful educational vignettes in an exact 2 x 2 grid of equal landscape rectangles, image aspect ratio 3:2. Four quadrants meet at exact center, no gutters, no frames, no lines, no text labels, no UI. Each quadrant: horizontal panoramic scene, LEFT 50 percent EMPTY very light pastel smooth sky with wispy clouds at bottom, all the objects grouped together on the far RIGHT, small magical star glints and a wispy light trail. Style: polished animated movie painterly 3D illustration, soft sunlight, detailed, playful and sophisticated, vivid colors, clean edges, dreamy. Each object cluster fills right half almost to bottom edge and is fully visible.
TOP LEFT quadrant: foreign languages. A picturesque red London telephone booth in foreground and the golden Big Ben clock tower plus a little British flag on the right side rising from white clouds against a very light airy powder BLUE sky.
TOP RIGHT quadrant: coding. A stylish open purple laptop with a glowing white </> symbol on its rich violet display, a few floating little 3D cubes. Very pale LILAC lavender sky with lavender clouds.
BOTTOM LEFT quadrant: natural science. Two beautiful glossy glass chemistry flasks filled with luminous turquoise and green bubbling liquid, green leaves, small floating bubbles, on the right. Very light MINT pastel sky and clouds.
BOTTOM RIGHT quadrant: history and geography. A classic ornate golden desk globe with blue oceans and tan continents on a small stack of antique books with a little ivory greek temple behind. Pale warm APRICOT cream sky and clouds. No people, no lettering, no captions or watermarks.

### study.webp

Use case: illustration-story. Full-bleed vertical 4:5 illustration of an inviting study desk by a huge open arched window in a magical white academy high above the clouds. View looking out over a sunlit sea of fluffy white clouds, very distant blue mountains and a tiny blue-roofed tower far in the distance, vivid azure sky, a white paper plane soaring with a sparkling gold swoosh. Foreground lower third: a beautiful sunlit light wooden study desk, one large open notebook and blue pen, stack of navy blue and teal textbooks on the left, a small green potted plant, blue coffee cup on the right, sunlight and dappled shadows. Sheer white curtains softly blowing at edges. Airy, fresh, inspiring. Rich, crisp, luminous painterly animated fantasy film concept art, bright sun, white, cobalt and sky blue with warm highlights, dreamy depth of field. No people, no writing, no text, logos, UI or watermarks.

## Góc học tập

Hai ảnh mới được tạo bằng công cụ imagegen tích hợp và nén thành WebP. CSS trong [workspace.css](../src/styles/workspace.css) đặt ảnh nền bên phải nội dung để tiêu đề và thao tác luôn là văn bản HTML.

- [welcome.webp](../src/assets/learning/welcome.webp) là khung cảnh học viện trên mây ở tab Tổng quan.
- [tabs.webp](../src/assets/learning/tabs.webp) chứa 9 minh họa xếp theo lưới 3 × 3. Mỗi tab còn lại lấy một ô theo thuộc tính data-art của StudyHeader.

### welcome.webp

Use case: illustration-story. A luminous panoramic background illustration for a learning dashboard. 3:1 very wide landscape. NO type, no text, no UI. Asymmetrical composition. Entire LEFT HALF empty near-white pale blue ethereal sunny sky with distant faint clouds. On RIGHT side, a smiling young Vietnamese university student with round glasses and short windswept dark hair, white and blue hoodie, wearing blue headphones around his neck, sitting cross legged on a small grassy floating island amongst clouds reading a big royal blue book. Golden sparkles, a pile of schoolbooks by his side. A majestic blue-roofed ivory clocktower academy on a distant hill on right edge. A single tiny white paper plane zips through bright blue skies on a thin swooping trail of sparkles. Breezy and uplifting. Subject occupies right third, large enough to read, centered at x=73%, full head visible with margin above, feet can crop. Premium stylized animated film painterly key art, warm sunlight, crisp edges, clean details, fresh green and saturated blue accents, hazy atmospheric depth. No typography or watermark or letters.

### tabs.webp

Use case: illustration-story. A single extremely precise 3 BY 3 sprite sheet consisting of nine DIFFERENT landscape mini illustrations. Total image landscape 3:2, 1800x1200. Each cell is 3:2. They touch at the exact thirds of width and height. No margins gaps lines borders UI text logos letters or numbers at all. Each illustration is a single iconic still life composition, centered with generous breathing room around all sides so objects are completely visible inside their own cell. Consistent beautiful 3D animated film style, soft sunlight, dimensional painterly textures, magical clouds at base and tiny light sparkles. Each has a very light pastel sky background, left edge fades to near-white sky. Dominant bright cobalt blue, golden and turquoise accents. Polished learning app artwork, appealing to university students.
Top row left: open cobalt passport style personal ID booklet with a stylized avatar silhouette portrait, tiny golden star. Top row center: blue analog clock with gold trim leaning on stack of blue books, flowing ribbon bookmark. Top row right: beautiful little white university building with blue roof and flag, green trees.
Middle row left: a large shiny golden lightbulb hovering above an open book, little stars. Middle row center: a glossy pink heart sitting on a small stack of pale violet books. Middle row right: a navy blue clipboard with a white sheet of check marks and a magnifying glass.
Bottom row left: stylish open blue laptop with glowing surface and a large gold pencil, coffee cup. Bottom row center: bright blue open file box overflowing with pastel question cards, one has a question mark. Bottom row right: loose sheets of paper with checkbox list, blue fountain pen, large green checkmark.
Remember exact 3x3 atlas of 9 full-bleed equally sized landscape cells without gutters. Clearly recognizable objects, minimal clean backgrounds.

## Kết quả bài thi

Ảnh [result.webp](../src/assets/learning/result.webp) được tạo bằng công cụ imagegen tích hợp ngày 14/12/2026 và nén thành WebP 1000 × 500. [exam.css](../src/styles/exam.css) dùng hình cúp khi máy chủ trả về trạng thái đạt. Nếu chưa đạt, trang dùng lại hình người học trong welcome.webp. Điểm số, thông tin trạng thái và vòng điểm do giao diện hiển thị độc lập với ảnh minh họa.

### result.webp

Create a beautiful premium 3D illustration as a wide landscape 2:1 Web app header asset for the results page of a Vietnamese study platform. Entire canvas is a dreamy luminous blue sky, puffy white clouds along lower edge, pale icy blue to vivid azure, sparkling sunlight from above right. A polished, tactile, rounded, warm golden trophy cup with curved golden handles and a subtly embossed five-pointed star on its front, a navy blue base, resting on two angled thick, closed hardcover books in vivid royal blue and periwinkle with white page edges. Floating curled royal-blue and gold ribbons and a few tiny starlight sparkles. Main 3D trophy and books group fully visible, centered at 67 percent of the image width, occupies 82 percent of image height. The left 40 percent is very pale sky fading to near white and little else. Exquisite stylized 3D render, soft contact shadows, rich cobalt and warm yellow, youthful and uplifting, serene. Keep the silhouette and handles clear even at thumbnail size. No text, no numbers, no logo, no screens, no border, no people.

## Chi tiết đề thi

Ảnh [quiz-detail.webp](../src/assets/learning/quiz-detail.webp) được tạo bằng công cụ imagegen tích hợp ngày 14/12/2026 và nén thành WebP 1100 × 550. [quiz-detail.css](../src/styles/quiz-detail.css) đặt hình minh họa bên phải tên đề. Tên môn, tiêu đề, tác giả và phiên bản dùng dữ liệu từ ứng dụng. Hình chỉ dùng để trang trí.

### quiz-detail.webp

Create one spectacular premium 3D illustration, wide landscape 2:1 ratio, intended as the right side of a hero background on a beautiful blue and white educational website. A tactile floating bright cobalt blue clipboard in three-quarter view, slightly tilted counterclockwise toward camera, has a shiny metallic blue clip, white paper, three blue check marks inside sky blue checkboxes, fine grey horizontal strokes suggesting writing, NO text. A large elegant golden yellow pencil rests diagonally across its lower right, pointing down-left. Beside the clipboard at the lower left sits a small expressive round blue stopwatch with a white face with simple tick marks, navy hands, no numerals. One small white origami paper plane looping away in the distance. A few magical golden four-point star sparkles, wispy white contrail. The whole central cluster floats softly among fluffy white clouds against a sunny azure-blue sky with glowing sun rays coming from the upper right. Art direct it like an exquisite playful polished product render, vivid blues and gentle warm gold, ray-traced light, velvety shadows, simple and elegant. Layout is important: group of objects completely visible, centered at x=65% of frame width, fills 85% of height with margin above and below. The left 34% of image is a very pale icy blue sky fading to almost white with no objects. Do not draw any website, UI, button, lettering, word, number, watermark, mascot, face or person.

## Bảng xếp hạng

Ảnh [leaderboard.webp](../src/assets/learning/leaderboard.webp) được tạo bằng công cụ ImageGen tích hợp ngày 14/12/2026 và nén thành WebP 1024 × 512. [Giao diện bảng xếp hạng](../src/styles/ranking.css) dùng ảnh làm nền cho phần tiêu đề bảng tự luyện. Huy chương trên bục vinh danh được dựng bằng CSS và biểu tượng Lucide. Vị trí, tên hiển thị và điểm lấy từ dữ liệu máy chủ.

### leaderboard.webp

A wide 2:1 high quality 3D illustration for the right side of a Vietnamese school quiz website leaderboard banner. Luminous azure sky, white fluffy soft cumulus clouds along bottom, sunlit rays from the upper right corner, magical four-point sparkle stars. A single large beautiful GOLD MEDAL, polished golden metal with thick embossed five-point star, tilted slightly in three-quarter view, with two elegant royal blue satin award ribbon tails with gold edges sweeping down and out beneath the medal. Two small curved golden laurel branches are arranged symmetrically beside the medal forming an open wreath. Tiny floating confetti curls of blue and gold around it. The iconic gold medal and laurels are floating among the clouds, beautifully rendered like a premium playful 3D product illustration, crisp warm golden highlights, rich blue reflections, soft shadows. The whole group is completely visible and centered on x=66 percent of the width, fills around 80% of the height, with empty space above. Keep the entire left third free of objects, pale sky fading almost to white. Simple silhouette suitable for a small banner. No lettering or numbers, no text, no logos, no people, no UI elements, no frame.

## Chi tiết lớp học và bài được giao

[Ảnh lớp học](../src/assets/learning/classroom.webp) được tạo bằng ImageGen tích hợp ngày 14/12/2026 và nén thành WebP 1024 × 512. Trang bài được giao dùng lại [minh họa chi tiết đề](../src/assets/learning/quiz-detail.webp). Các hình nền trang trí không chứa thông tin về người học hoặc đề thi.

### classroom.webp

A wide 2:1 premium stylized 3D illustration for the right side of a Vietnamese educational website banner. Bright azure sky with billowing white cotton clouds and a few magical four point sparkle stars in golden sunlight. A delightful miniature open-front classroom diorama on a tiny floating cloud, a blue framed dark teal chalkboard with a simple hand-drawn chalk outline of a ringed planet and stars, two light wood school desks and blue chairs, a small stack of blue and yellow textbooks, an orange pencil cup, a small green plant and a white paper plane flying nearby with a curved trail. Slightly elevated three-quarter view like a charming isometric toy model. Smooth rounded forms, soft ambient occlusion and subtle shadows, elegant polished details, blue, white and warm honey palette. The complete miniature classroom group is centered at 67 percent of the width, fills about 80 percent of the height, with some air above and below. Keep the entire left third free of objects, pale blue sky fading to near white at the left edge. Very clear and readable as a small header illustration. No letters, numbers, text, people, logo or borders.

## Bảng điểm lớp

Ảnh [gradebook.webp](../src/assets/learning/gradebook.webp) được tạo bằng ImageGen tích hợp ngày 14/12/2026 và nén thành WebP 1024 × 512. Hình sổ điểm dùng để trang trí tiêu đề. Biểu đồ và số liệu bên dưới sử dụng kết quả của bài được giao từ máy chủ.

### gradebook.webp

A 2:1 wide premium playful 3D illustration for the right side of a Vietnamese school gradebook website banner. Bright azure sky with sun rays from the top right, soft white cumulus clouds, magical tiny four-point stars. In the right two thirds, a gently floating open royal blue hardcover gradebook shown at a tilted three-quarter angle, cream-white pages with a few abstract pale blue horizontal lines, small round green checkmarks on the left page, three chunky rising turquoise and royal blue chart columns on the right page, a shiny small golden star floating just over the tallest bar, a long orange school pencil along the side. Tiny white paper plane in the upper right. Refined toy-like materials, rounded edges, realistic soft ambient occlusion and shadows, glossy highlights, vivid blue white palette with warm gold accents, clear simple silhouette. The whole group is centered around x=65 percent of the width and fits fully into 78 percent of the height with some space above and below, no cropping. Left third empty pale sky fading to near-white at the left edge. NO letters, numbers, text, logos, UI, borders or people.

## Bốn lĩnh vực bổ sung

[fields-more.webp](../src/assets/learning/fields-more.webp) được tạo ngày 14/12/2026 bằng imagegen tích hợp, nén WebP. Bốn phần lần lượt minh họa kinh tế, nghệ thuật và thể thao, kỹ năng sống, tổng hợp và tư duy.

### fields-more.webp

Use case: stylized-concept. Single illustration atlas of four matching beautiful educational vignettes in an exact 2 x 2 grid of equal landscape rectangles, entire image aspect ratio 3:2 landscape. Four quadrants meet at exact center, no gutters, no frames, no lines, no text labels, no UI. Each quadrant: horizontal panoramic scene, LEFT 52 percent EMPTY very light pastel smooth sky with wispy clouds at bottom, all the objects grouped together on the far RIGHT, small magical star glints and a wispy light trail. Style: polished animated movie painterly 3D illustration, soft sunlight, detailed, playful and sophisticated, vivid colors, clean edges, dreamy. Each object cluster fills right half almost to bottom edge and is fully visible.
TOP LEFT quadrant: economics. A rich teal rising 3-column bar graph with a sweeping golden upwards arrow and stack of shiny gold coins in front, on the right against very pale mint-green sky.
TOP RIGHT quadrant: art & sports. A lovely wooden art palette with colorful paint dollops and brushes, a small classic black and white soccer ball and a floating musical note in front. Very pale pink sky.
BOTTOM LEFT quadrant: life skills. A large beautiful open polished brass pocket compass with bright red needle and deep blue dial, with small origami paper airplane rising next to it on the right. Icy turquoise pastel sky and clouds.
BOTTOM RIGHT quadrant: general knowledge. A glowing yellow lightbulb hovering above a beautiful open blue hardcover book on the far right with pale lavender background sky, little sparks and clouds. No people, no lettering, no captions or watermarks.
