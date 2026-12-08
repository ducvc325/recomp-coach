export const JOINT_QRH_CATALOG = [
  {
    id: "elbow_medial",
    label: "Ê mặt trong khuỷu tay (Golfer's Elbow)",
    symptom: "Nhói mặt trong cùi chỏ khi kéo xà, nắm chặt đòn hoặc xách vật nặng.",
    cause: "Tổng khối lượng kéo tuần vượt tốc độ phục hồi gân gập cổ tay hoặc bóp ngón cái quá chặt.",
    actions: [
      "Đổi bài Chin-up sang kéo trên Ring (cho phép cổ tay tự xoay tự nhiên).",
      "Hạ bài Pull-up EMOM xuống 8 hiệp x 3 reps trong 2 tuần tới.",
      "Sử dụng Monkey Grip (ngón cái cùng phía 4 ngón kia) ở các bài kéo."
    ],
    affectedTags: ["vertical_pull", "emom_pull"]
  },
  {
    id: "shoulder_anterior",
    label: "Tức mặt trước khớp vai / Vai gáy",
    symptom: "Căng buốt vùng vai trước khi xuống sâu bài Dips, Push-up hoặc mỏi cứng cổ vai gáy.",
    cause: "Xuống quá sâu khi bả vai cuộn về trước hoặc mỏi cơ thang trên sau nhiều giờ đứng lớp.",
    actions: [
      "Giới hạn biên độ Dips / Push-up ở mức bắp tay song song mặt sàn.",
      "Tạm giữ mức tạ đeo 0kg ở bài Dips trong 2 tuần.",
      "Thực hiện đủ bài Ring Face Pull / Band Pull-Apart ép chặt bả vai sau."
    ],
    affectedTags: ["dip", "horizontal_push"]
  },
  {
    id: "wrist_strain",
    label: "Mỏi / Đau cổ tay khi chống",
    symptom: "Đau nhói cổ tay khi gập 90 độ chống đẩy dưới sàn hoặc tập Handstand.",
    cause: "Góc duỗi cổ tay quá gắt dưới tải trọng cơ thể.",
    actions: [
      "Với chống đẩy: chuyển sang nắm trên Parallettes 30cm để thẳng trục cổ tay.",
      "Với Handstand: chống trực tiếp trên sàn phẳng, xoay tay mở chữ V 15-20° và kê mép thảm 1-2cm dưới gốc lòng bàn tay (không tập trên Para cao).",
      "Xoay làm nóng cổ tay tối thiểu 60 giây trước buổi tập."
    ],
    affectedTags: ["wrist_load"]
  },
  {
    id: "lumbar_fatigue",
    label: "Mỏi thắt lưng dưới (Cột sống)",
    symptom: "Căng cứng vùng thắt lưng sau ngày đứng giảng lâu hoặc sau bài RDL / Squat.",
    cause: "Võng lưng do nhả gồng cơ bụng hoặc tích lũy tải nén dọc cột sống.",
    actions: [
      "Treo xà thả lỏng (Dead Hang) 2 hiệp x 30s cuối buổi để giải nén đĩa đệm.",
      "Giữ chặt lưng dưới dán sàn ở Dead Bug / Hollow Body; không tăng thêm tạ ở bài RDL tuần tới."
    ],
    affectedTags: ["hinge", "squat"]
  },
  {
    id: "knee_patella",
    label: "Căng tức khớp gối",
    symptom: "Ê vùng bánh chè khi xuống sâu Squat hoặc nhảy dây.",
    cause: "Đầu gối đổ chụm vào trong hoặc mặt sàn nhảy dây quá cứng.",
    actions: [
      "Đổi bài nhảy dây sang Step-ups bục thấp 20cm hoặc đi bộ tại chỗ.",
      "Ở bài Squat / Split Squat: đổ nhẹ thân người về trước 30 độ và đạp lực qua gót chân."
    ],
    affectedTags: ["squat", "jump_rope"]
  }
];

export const SKILL_TREES = [
  {
    id: "front_lever",
    name: "Nhánh Kéo Tĩnh: Front Lever (Trên Ring)",
    tiers: [
      { id: "fl_1", name: "Bậc 1: Active Hang & Scapular Pull", target: "3 x 30s vững" },
      { id: "fl_2", name: "Bậc 2: Tuck Front Lever (Co gối sát ngực)", target: "4 x 20s giữ lưng song song sàn (xác nhận 3 buổi)" },
      { id: "fl_3", name: "Bậc 3: Advanced Tuck Front Lever (Mở hông 90°)", target: "4 x 12s lưng phẳng thẳng tắp" },
      { id: "fl_4", name: "Bậc 4: One-Leg / Straddle Front Lever", target: "4 x 8-10s kiểm soát toàn thân" }
    ]
  },
  {
    id: "handstand",
    name: "Nhánh Đẩy Dọc & Mở Vai: Handstand",
    tiers: [
      { id: "hs_1", name: "Bậc 1: Pike Hold chân kê ghế 50cm", target: "3 x 30s đẩy vai sát tai" },
      { id: "hs_2", name: "Bậc 2: Chest-to-Wall Handstand Chống Sàn (Góc 65-80°)", target: "3 x 45s gồng Hollow Body trên sàn phẳng (kê mép thảm 1-2cm nếu cần)" },
      { id: "hs_3", name: "Bậc 3: Chest-to-Wall Sát Tường + Nhấp chân (Toe Pulls)", target: "4 x 20s tách nhẹ 1 chân tìm điểm thăng bằng" },
      { id: "hs_4", name: "Bậc 4: Freestanding Handstand (Đứng tự do)", target: "Giữ tự do 10-15s an toàn" }
    ]
  },
  {
    id: "lsit_support",
    name: "Nhánh Trụ Vai & Cơ Lõi: Ring Support & L-Sit",
    tiers: [
      { id: "ls_1", name: "Bậc 1: Parallettes Tuck L-Sit", target: "3 x 20s nhấn vai giải nén cột sống" },
      { id: "ls_2", name: "Bậc 2: RTO Ring Support Hold (Xoay Ring 45°)", target: "3 x 30s thẳng khớp khuỷu tay" },
      { id: "ls_3", name: "Bậc 3: One-Leg L-Sit trên Parallettes", target: "3 x 15s mỗi chân" },
      { id: "ls_4", name: "Bậc 4: Full L-Sit Trên Parallettes / Ring Tuck L-Sit", target: "3 x 20s chuẩn kỹ thuật (xác nhận 3 buổi)" }
    ]
  }
];
