export const PROGRAM_TEMPLATES = [
  {
    id: "recomp_v8_male_39",
    templateVersion: 22,
    name: "Recomp & Ring Skills V8 (Nam 39+ — Bản chuẩn cá nhân)",
    audience: "Nam 39 tuổi | 170cm - 70kg | Giáo viên | Tăng cơ giảm mỡ, Ring Skills & Bảo vệ cột sống",
    cycleWeeks: 4,
    deloadWeek: 4,
    deloadStrategy: "keep_weight_cut_volume",
    defaultStartWeek: 3,
    defaultStartDayIndex: 4,
    warmup: [
      "Xoay kỹ các khớp (2 phút): Cổ tay, cổ chân, vai, hông, gối.",
      "Scapular Push-up (10 reps): Chống đẩy bả vai thẳng tay làm nóng khớp vai.",
      "Hollow Body Hold (30s): Nằm ngửa gồng bụng, dán chặt thắt lưng xuống sàn.",
      "Arch Body Hold (20s) + Support Hold (20s) + Dead Hang (20s): Mở vai và giải nén cột sống."
    ],
    days: [
      {
        id: "v8_d1",
        name: "Thứ 2: Upper A — Sức Mạnh Kéo & Ring Đẩy",
        workoutStyle: "straight",
        estimatedMinutes: 60,
        exercises: [
          {
            id: "v8_wpu",
            name: "Weighted Pull-up (Xà đơn đeo tạ)",
            equipment: "belt_backpack",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 6,
            minReps: 4,
            maxReps: 6,
            weight: 17,
            stepKg: 1,
            maxSafeWeight: 20,
            restSec: 180,
            transitionSec: 120,
            tempo: "3-0-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            backOff: {
              reps: 10,
              weight: 0,
              restBeforeSec: 90,
              tempo: "1-0-1-0"
            },
            jointTags: ["vertical_pull"],
            cues: [
              "Giai đoạn 1: Nắm Monkey Grip, bẻ cong thanh xà, đập cùi chỏ xuống sườn. Xong các hiệp tạ nặng nghỉ 90s tháo hết tạ kéo thêm 1 hiệp Back-off xả cơ (0kg, Tempo 1-0-1-0).",
              "Giai đoạn 2 (Đỉnh 20kg): Giữ 20kg, dừng tĩnh 1s khi cằm qua xà, rút nghỉ còn 150s (hoặc chuyển Archer Pull-up trên Ring).",
              "Giai đoạn 3 (Bảo toàn 40+): Duy trì 2 hiệp x 6 reps @ 20kg sắc nét để giữ trọn cơ xô."
            ]
          },
          {
            id: "v8_rpu",
            name: "Ring Deficit Push-up (Ring cách đất 10cm)",
            equipment: "rings_backpack",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 12,
            weight: 0,
            stepKg: 2,
            maxSafeWeight: 12,
            restSec: 120,
            transitionSec: 90,
            tempo: "3-1-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["horizontal_push"],
            cues: [
              "Giai đoạn 1: Xuống sâu chậm 3s, lên đỉnh xoay nhẹ Ring ra ngoài (RTO), gồng mông không võng lưng.",
              "Giai đoạn 2 (Phá trần Ring): Xoay ngửa Ring 45 độ suốt hành trình (RTO Push-up), rút nghỉ còn 90s.",
              "Giai đoạn 3 (Bảo toàn): Duy trì 2 hiệp x 12 reps kiểm soát tuyệt đối."
            ]
          },
          {
            id: "v8_rrow",
            name: "Ring Inverted Row (Ring ngang thắt lưng)",
            equipment: "rings_backpack",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 14,
            weight: 0,
            stepKg: 2,
            maxSafeWeight: 10,
            restSec: 120,
            transitionSec: 60,
            tempo: "2-1-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["vertical_pull"],
            cues: [
              "Giai đoạn 1: Kéo về phía chân ngực/xương ức, ép chặt 2 bả vai giữ 1s. Đủ 3x14 -> kê chân lên ghế 30cm (hoặc đeo balo ngược trước ngực).",
              "Giai đoạn 2 (Kê chân cao / Archer Row): Đặt gót lên ghế, người song song mặt sàn (hoặc kéo lệch Archer Ring Row).",
              "Giai đoạn 3 (Bảo toàn): Duy trì 2 hiệp x 12 reps kê chân cao."
            ]
          },
          {
            id: "v8_rfp",
            name: "Ring Face Pull (Vai sau & Chóp xoay)",
            equipment: "rings",
            trackingType: "bw_reps",
            sets: 3,
            reps: 15,
            minReps: 15,
            maxReps: 20,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 60,
            transitionSec: 45,
            tempo: "2-0-2-1",
            targetRir: 0,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Kéo Ring về phía trán, mở khuỷu tay cao ra sau, giữ đỉnh 1-2s, tuyệt đối không nhún vai rụt cổ."
            ]
          },
          {
            id: "v8_deadbug",
            name: "Dead Bug Duỗi Thẳng Chân (Tổng 2 bên)",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 3,
            reps: 20,
            minReps: 20,
            maxReps: 24,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 60,
            transitionSec: 45,
            tempo: "3-1-1-0",
            targetRir: 0,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "10 reps mỗi bên chân (tổng 20). Đè chặt thắt lưng xuống sàn, thở mạnh ra khi hạ chân."
            ]
          },
          {
            id: "v8_jr1",
            name: "Nhảy Dây Ngắt Quãng (10 phút)",
            equipment: "jump_rope",
            trackingType: "interval",
            sets: 5,
            reps: 1,
            workSec: 90,
            restSec: 30,
            weight: 0,
            tempo: "Nhịp đều",
            targetRir: 2,
            jointTags: ["jump_rope"],
            cues: [
              "5 hiệp × 2 phút (90 giây nhảy đều - 30 giây nghỉ). Quay dây bằng cổ tay, tiếp đất êm bằng nửa trước bàn chân."
            ]
          }
        ]
      },
      {
        id: "v8_d2",
        name: "Thứ 3: Lower A — Đùi Trước, Mông & Vai Giữa (Không Nén Lưng)",
        workoutStyle: "straight",
        estimatedMinutes: 55,
        exercises: [
          {
            id: "v8_bss",
            name: "Bulgarian Split Squat (Ghi TỔNG tạ 2 tay + Balo)",
            equipment: "dumbbell_pair_total",
            trackingType: "weighted_reps",
            unilateral: true,
            switchSideSec: 12,
            sets: 3,
            reps: 12,
            minReps: 8,
            maxReps: 12,
            weight: 10,
            stepKg: 2,
            maxSafeWeight: 28,
            restSec: 150,
            transitionSec: 150,
            tempo: "3-1-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["squat"],
            cues: [
              "Giai đoạn 1: Hiện 10kg tổng (2 quả 5kg). Úp mu chân sau lên ghế, đổ người 30 độ, đạp mạnh gót trước. Luôn lắp đòn đối xứng.",
              "Giai đoạn 2 (Phá trần 1.5 Reps): Giữ 28kg tổng, xuống đáy -> lên nửa -> xuống đáy -> đạp thẳng lên = 1 rep.",
              "Giai đoạn 3 (Bảo toàn): Duy trì 2 hiệp x 10 reps @ 28kg chuẩn mực."
            ]
          },
          {
            id: "v8_rdl",
            name: "Dumbbell RDL (Ghi mức tạ MỖI TAY)",
            equipment: "dumbbell_each",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 16,
            minReps: 10,
            maxReps: 18,
            weight: 14,
            stepKg: 0,
            maxSafeWeight: 14,
            restSec: 150,
            transitionSec: 90,
            tempo: "3-2-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["hinge"],
            cues: [
              "Giai đoạn 1: Đã kịch trần bánh tạ 14kg/tay. Dừng tĩnh 2s ở điểm căng đùi sau, tạ trượt sát ống đồng lên đủ 3x18.",
              "Giai đoạn 2 (B-Stance RDL nhân đôi tải): Giữ 14kg/tay, chân trước chịu 80% lực, mũi chân sau chống hờ giữ thăng bằng (10-12 reps/chân).",
              "Giai đoạn 3 (Bảo toàn): Duy trì 2 hiệp x 12 reps/chân thế B-Stance."
            ]
          },
          {
            id: "v8_calf",
            name: "Standing Calf Raise (Đeo Balo đứng bậc cao)",
            equipment: "backpack",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 17,
            minReps: 15,
            maxReps: 20,
            weight: 14,
            stepKg: 2,
            maxSafeWeight: 20,
            restSec: 75,
            transitionSec: 60,
            tempo: "3-1-1-1",
            targetRir: 0,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Xuống sâu giãn hết cỡ gân gót 1s, lên đỉnh siết chặt bắp chuối 1s, không nhún lấy đà."
            ]
          },
          {
            id: "v8_lat_d2",
            name: "Leaning Lateral Raise (Bay vai nghiêng người - Mỗi bên)",
            equipment: "dumbbell_single",
            trackingType: "weighted_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 15,
            minReps: 15,
            maxReps: 20,
            weight: 5,
            stepKg: 1,
            maxSafeWeight: 7,
            restSec: 60,
            transitionSec: 45,
            tempo: "2-0-1-1",
            targetRir: 0,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Giai đoạn 1: Vai giữa tươi trong ngày tập chân — một tay vịn cột nghiêng người, tay kia nắm Monkey Grip dẫn bằng khuỷu tay ném tạ ra xa (5kg đúc -> kịch 3x20 tự sang Giai đoạn 2 nếu chưa lắp đòn 5.5-6kg).",
              "Giai đoạn 2 (Phá trần với quả 5kg): Giữ nguyên quả 5kg đúc, lên đỉnh ngang vai dừng tĩnh 2 giây (Tempo 2-0-1-2) và hạ chậm 3 giây.",
              "Giai đoạn 3 (Bảo toàn vai 3D): Duy trì 2 hiệp x 18 reps giữ đỉnh 2s chuẩn mực."
            ]
          },
          {
            id: "v8_pallof",
            name: "Pallof Press Với Dây Tím (Mỗi bên)",
            equipment: "band",
            trackingType: "bw_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 12,
            minReps: 12,
            maxReps: 15,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 60,
            tempo: "2-2-2-0",
            targetRir: 0,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "12 reps mỗi bên. Khép hẹp 2 chân tăng độ khó, gồng cứng bụng chống lại lực xoay ngang của dây."
            ]
          }
        ]
      },
      {
        id: "v8_d3",
        name: "Thứ 4: Upper B — Ring Skill Front Lever & Tay Sau",
        workoutStyle: "straight",
        estimatedMinutes: 50,
        exercises: [
          {
            id: "v8_tfl",
            name: "Skill: Tuck Front Lever Trên Ring",
            equipment: "rings",
            trackingType: "timed_hold",
            sets: 4,
            reps: 1,
            workSec: 10,
            maxWorkSec: 20,
            restSec: 90,
            transitionSec: 120,
            weight: 0,
            tempo: "Tĩnh",
            targetRir: 2,
            confirmNeeded: 3,
            skillTreeId: "front_lever",
            jointTags: ["vertical_pull"],
            cues: [
              "Tập đầu buổi khi thần kinh tươi: Tay thẳng khóa khớp, nhấn bả vai xuống, co gối sát ngực giữ lưng song song mặt đất."
            ]
          },
          {
            id: "v8_dip",
            name: "Parallel Bar Dips (Xà kép)",
            equipment: "belt_backpack",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 6,
            maxReps: 10,
            weight: 0,
            stepKg: 2,
            maxSafeWeight: 20,
            restSec: 150,
            transitionSec: 90,
            tempo: "3-0-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["dip"],
            cues: [
              "Giai đoạn 1: Xuống chậm 3s đến khi bắp tay song song sàn, nhấn vai xa tai, gồng Hollow Body.",
              "Giai đoạn 2 (Đỉnh xà kép / Ring Dip): Rút nghỉ còn 120s hoặc tháo hết tạ chuyển sang Ring Dips 0kg trên vòng treo.",
              "Giai đoạn 3 (Bảo toàn): Duy trì 2 hiệp x 10 reps chuẩn mực."
            ]
          },
          {
            id: "v8_chin",
            name: "Chin-up Không Đeo Tạ (Dưỡng gân khuỷu tay)",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 3,
            reps: 8,
            minReps: 8,
            maxReps: 12,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 120,
            transitionSec: 90,
            tempo: "2-0-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["vertical_pull"],
            cues: [
              "Tuyệt đối không đeo thêm tạ ngày Thứ 4. Đập cùi chỏ xuống sườn, kéo ngực chạm xà, dừng ở RIR 2."
            ]
          },
          {
            id: "v8_dcpu",
            name: "Decline Deficit Push-up (Para 30cm, chân cao 50cm)",
            equipment: "backpack",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 12,
            weight: 0,
            stepKg: 2,
            maxSafeWeight: 12,
            restSec: 120,
            transitionSec: 60,
            tempo: "2-0-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["horizontal_push"],
            cues: [
              "Giai đoạn 1: Khép nách 45 độ hình mũi tên, xuống sâu giữa 2 thanh Parallettes cảm nhận ngực trên căng.",
              "Giai đoạn 2 (Dừng đáy 2s): Giữ trần 12kg, dừng tĩnh 2s ở đáy sâu nhất, rút nghỉ 90s.",
              "Giai đoạn 3 (Bảo toàn): Duy trì 2 hiệp x 12 reps."
            ]
          },
          {
            id: "v8_hkr",
            name: "Hanging Knee Raise (Treo xà cuộn bụng dưới)",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 14,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 75,
            tempo: "3-0-2-1",
            targetRir: 0,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Giai đoạn 1: Gồng vai Active Hang, cuộn xương chậu lên ngực giữ 1s, hạ chậm 3s không đung đưa.",
              "Giai đoạn 2 (Duỗi thẳng chân): Cuộn gối lên ngực rồi duỗi thẳng chân hạ chậm 3s (Eccentric Leg Raise)."
            ]
          }
        ]
      },
      {
        id: "v8_d4",
        name: "Thứ 5: Lower B — Full L-Sit, Chuỗi Sau & Paused Squat",
        workoutStyle: "straight",
        estimatedMinutes: 50,
        exercises: [
          {
            id: "v8_lsit",
            name: "Skill: Full L-Sit Trên Parallettes",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            sets: 3,
            reps: 1,
            workSec: 10,
            maxWorkSec: 20,
            restSec: 90,
            transitionSec: 90,
            weight: 0,
            tempo: "Tĩnh",
            targetRir: 1,
            confirmNeeded: 3,
            skillTreeId: "lsit_support",
            jointTags: [],
            cues: [
              "Tập đầu buổi khi tay sau & đùi trước còn tươi: Nắm chắc Parallettes 30cm, nhấn vai xa tai, khóa thẳng gối vuốt mũi chân giữ lưng thẳng 10-20s.",
              "Giai đoạn 2 (Đỉnh 20s / Ring L-Sit): Khi giữ vững 3x20s sạch trên Parallettes, nâng cấp sang V-Sit nhẹ (đẩy hông tiến trước tay) hoặc Ring Tuck L-Sit trên vòng treo."
            ]
          },
          {
            id: "v8_slrdl",
            name: "Single Leg RDL Với Tạ Ấm (Mỗi bên)",
            equipment: "kettlebell_or_single_db",
            trackingType: "weighted_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 12,
            minReps: 10,
            maxReps: 15,
            weight: 12,
            stepKg: 2,
            maxSafeWeight: 18,
            restSec: 120,
            transitionSec: 150,
            tempo: "4-0-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["hinge"],
            cues: [
              "Cầm Kettlebell 12kg tay đối diện chân trụ, hạ chậm 4s hướng tạ về ngón chân út để khóa cân bằng hông. Vượt 12kg có thể dồn bánh vào 1 đòn đơn."
            ]
          },
          {
            id: "v8_goblet",
            name: "Paused Goblet Squat (Khóa trần Balo 24kg)",
            equipment: "backpack",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 10,
            maxReps: 15,
            weight: 24,
            stepKg: 0,
            maxSafeWeight: 24,
            restSec: 150,
            transitionSec: 75,
            tempo: "3-2-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["squat"],
            cues: [
              "Giai đoạn 1: Khóa trần 24kg bảo vệ lưng, dừng tĩnh 2 giây ở đáy sâu (Ass to grass) triệt tiêu đà bật.",
              "Giai đoạn 2 (Phá trần 1.5 Reps): Xuống đáy -> lên nửa -> xuống đáy -> đứng thẳng lên = tính 1 rep.",
              "Giai đoạn 3 (Bảo toàn): Duy trì 2 hiệp x 12 reps kiểu 1.5 Reps."
            ]
          },
          {
            id: "v8_slbridge",
            name: "Single Leg Glute Bridge (Đặt tạ lên hông - Mỗi bên)",
            equipment: "single_weight",
            trackingType: "weighted_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 12,
            minReps: 10,
            maxReps: 15,
            weight: 5,
            stepKg: 7,
            maxSafeWeight: 12,
            restSec: 60,
            tempo: "2-0-1-2",
            targetRir: 0,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Ấn gót chân, nhấc mũi chân, lên đỉnh ống đồng vuông góc sàn siết mông 2s. Đủ 3x15 @ 5kg -> đổi lên Kettlebell 12kg."
            ]
          }
        ]
      },
      {
        id: "v8_d5",
        name: "Thứ 6: Upper Mix — EMOM Volume, Pump & Đốt Mỡ",
        workoutStyle: "straight",
        estimatedMinutes: 50,
        exercises: [
          {
            id: "v8_emom",
            name: "Pull-up Volume EMOM",
            equipment: "bodyweight",
            trackingType: "emom",
            sets: 12,
            reps: 4,
            minReps: 4,
            maxReps: 6,
            workSec: 60,
            restSec: 0,
            transitionSec: 120,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            tempo: "1-0-1-0",
            targetRir: 2,
            confirmNeeded: 3,
            jointTags: ["emom_pull", "vertical_pull"],
            cues: [
              "Mỗi đầu phút kéo nhanh dứt khoát (không đeo tạ), nghỉ phần thời gian còn dư. Đạt đủ 12 hiệp trong 3 buổi -> tự nâng +1 rep/phút (trần 6 reps/phút)."
            ]
          },
          {
            id: "v8_diamond",
            name: "Diamond Push-up (Tay sau & Ngực trong)",
            equipment: "backpack",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 12,
            weight: 0,
            stepKg: 2,
            maxSafeWeight: 12,
            restSec: 120,
            transitionSec: 60,
            tempo: "2-0-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["wrist_load", "horizontal_push"],
            cues: [
              "Giai đoạn 1: Nếu mỏi cổ tay nắm hẹp trên Parallettes 30cm. Nghỉ 120s chuẩn bài đa khớp. Đủ 3x12 trong 2 buổi -> đeo Balo +2kg (trần 12kg).",
              "Giai đoạn 2 (Phá trần 12kg): Kê chân cao 30cm trên ghế và dừng đáy 1s.",
              "Giai đoạn 3 (Bảo toàn): Duy trì 2 hiệp x 12 reps chuẩn mực."
            ]
          },
          {
            id: "v8_lat",
            name: "Leaning Lateral Raise (Bay vai nghiêng người - Mỗi bên)",
            equipment: "dumbbell_single",
            trackingType: "weighted_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 15,
            minReps: 15,
            maxReps: 20,
            weight: 5,
            stepKg: 1,
            maxSafeWeight: 7,
            restSec: 60,
            transitionSec: 45,
            tempo: "2-0-1-1",
            targetRir: 0,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Giai đoạn 1: Một tay vịn cột nghiêng người, tay kia nắm Monkey Grip dẫn bằng khuỷu tay ném tạ ra xa (5kg đúc -> nếu có vỏ đòn sắt ~1.5-2kg mới lắp được 2|2 thành 5.5-6kg; nếu vỏ đòn nhẹ = 0kg thì kịch 3x20 sẽ tự sang Giai đoạn 2).",
              "Giai đoạn 2 (Phá trần với quả 5kg): Giữ nguyên quả 5kg đúc, lên đỉnh ngang vai dừng tĩnh 2 giây (Tempo 2-0-1-2) và hạ chậm 3 giây.",
              "Giai đoạn 3 (Bảo toàn vai 3D): Duy trì 2 hiệp x 18 reps giữ đỉnh 2s chuẩn mực."
            ]
          },
          {
            id: "v8_sideplank",
            name: "Side Plank Tĩnh (Từng bên Trái & Phải)",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 1,
            workSec: 45,
            maxWorkSec: 60,
            restSec: 45,
            transitionSec: 45,
            weight: 0,
            tempo: "Tĩnh",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Đồng hồ tự động đếm đủ 2 bên mỗi hiệp: Bên Trái 45s -> 10s lật người -> Bên Phải 45s -> Nghỉ 45s. Giữ thẳng trục cột sống, không nhún hông."
            ]
          },
          {
            id: "v8_jr2",
            name: "Nhảy Dây Đốt Mỡ Cuối Buổi (12 phút)",
            equipment: "jump_rope",
            trackingType: "interval",
            sets: 6,
            reps: 1,
            workSec: 90,
            restSec: 30,
            weight: 0,
            tempo: "Nhanh vừa",
            targetRir: 1,
            jointTags: ["jump_rope"],
            cues: [
              "6 hiệp × 2 phút (90 giây nhảy nhịp nhanh vừa - 30 giây nghỉ) đẩy tiêu hao calo cuối buổi."
            ]
          }
        ]
      },
      {
        id: "v8_d6",
        name: "Thứ 7: Nghỉ Chủ Động (~28p: Wall Handstand, Prehab & ~170 kcal)",
        workoutStyle: "straight",
        estimatedMinutes: 28,
        exercises: [
          {
            id: "v8_hs",
            name: "Skill: Chest-to-Wall Handstand (Chống sàn phẳng)",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            sets: 3,
            reps: 1,
            workSec: 25,
            maxWorkSec: 45,
            restSec: 90,
            transitionSec: 60,
            weight: 0,
            tempo: "Tĩnh",
            targetRir: 2,
            confirmNeeded: 3,
            skillTreeId: "handstand",
            jointTags: ["wrist_load"],
            cues: [
              "Chống sàn phẳng (KHÔNG cần Parallettes): Xoay nhẹ 2 tay mở chữ V 15-20° hoặc kê mép thảm dày 1-2cm dưới gốc lòng bàn tay. Bước chân lên tường giữ góc nghiêng an toàn 60-75° (cách tường 50cm), đẩy vai sát tai. Nếu mới tập thấy chóng mặt: thay bằng Pike Hold chống sàn chân kê ghế 50cm."
            ]
          },
          {
            id: "v8_ring_y",
            name: "Ring Y-Raise (Prehab Cầu vai dưới)",
            equipment: "rings",
            trackingType: "bw_reps",
            sets: 3,
            reps: 10,
            minReps: 10,
            maxReps: 15,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 60,
            transitionSec: 45,
            tempo: "2-0-2-1",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Tập nhẹ phục hồi: kéo người lên tạo hình chữ Y với hai tay thẳng, hạ chậm kiểm soát bả vai."
            ]
          },
          {
            id: "v8_ring_t",
            name: "Ring T-Raise (Prehab Vai sau & Chống gù)",
            equipment: "rings",
            trackingType: "bw_reps",
            sets: 3,
            reps: 10,
            minReps: 10,
            maxReps: 15,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 60,
            transitionSec: 45,
            tempo: "2-0-2-1",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Mở ngang hai tay tạo chữ T, ép bả vai sau, thả lỏng cổ."
            ]
          },
          {
            id: "v8_jr3",
            name: "Nhảy Dây Phục Hồi (~170 kcal / 15 phút)",
            equipment: "jump_rope",
            trackingType: "interval",
            sets: 6,
            reps: 1,
            workSec: 120,
            restSec: 30,
            weight: 0,
            tempo: "Nhẹ nhàng",
            targetRir: 2,
            jointTags: ["jump_rope"],
            cues: [
              "6 hiệp × 2 phút nhảy nhẹ Zone 2 - 30 giây nghỉ (tổng 15 phút), đốt mỡ êm khớp và kích thích tuần hoàn máu phục hồi."
            ]
          }
        ]
      }
    ]
  },
  {
    id: "female_38_vip_circuit",
    templateVersion: 16,
    name: "Độ Dáng & Săn Chắc Toàn Thân VIP (Nữ 38+ — Circuit 30p)",
    audience: "Nữ 38 tuổi | Giáo viên | 1m57 - 54kg | Săn mông đùi, giảm mỡ toàn thân, trị mỏi vai gáy & lưng",
    cycleWeeks: 4,
    deloadWeek: 4,
    deloadStrategy: "keep_weight_cut_volume",
    defaultStartWeek: 1,
    defaultStartDayIndex: 0,
    warmup: [
      "Xoay kỹ các khớp (2 phút): Cổ tay, cổ chân, vai, hông, gối.",
      "Ép dọc, ép ngang (2 phút): Làm mềm khớp hông và đùi như thể dục nhịp điệu.",
      "Chạy bước nhỏ tại chỗ (1 phút): Làm ấm toàn thân trước khi vào vòng Circuit."
    ],
    days: [
      {
        id: "fvip_d1",
        name: "Thứ 2: Chân & Mông (Glutes Focus — Circuit 3 Vòng)",
        workoutStyle: "circuit",
        circuitRounds: 3,
        circuitRestSec: 90,
        minCircuitRestSec: 60,
        estimatedMinutes: 30,
        exercises: [
          {
            id: "fvip_goblet",
            name: "1. Goblet Squat (Đùi trước, Mông)",
            equipment: "dumbbell_single",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 15,
            minReps: 15,
            maxReps: 20,
            weight: 3,
            stepKg: 2,
            maxSafeWeight: 8,
            restSec: 0,
            tempo: "3-0-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["squat"],
            cues: [
              "Ôm tạ 3kg trước ngực, lưng thẳng, đẩy mông ra sau như ngồi ghế. Xuống hít sâu 3s, lên thở ra, mở gối theo hướng mũi chân."
            ]
          },
          {
            id: "fvip_bridge",
            name: "2. Glute Bridge Với Dây Miniband (Mông, Lưng dưới)",
            equipment: "miniband",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 20,
            minReps: 20,
            maxReps: 25,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 0,
            tempo: "2-0-1-2",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Đeo dây Miniband trên gối, nằm ngửa ấn gót chân đẩy hông lên cao. Lên đỉnh siết chặt mông giữ 2 giây, mở gối căng dây."
            ]
          },
          {
            id: "fvip_sllr",
            name: "3. Side Lying Leg Raise (Hõm mông 2 bên - Mỗi bên)",
            equipment: "bodyweight",
            trackingType: "circuit_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 15,
            minReps: 15,
            maxReps: 20,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 90,
            tempo: "2-0-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Nằm nghiêng đá chậm chân trên lên trần nhà (15 cái/bên), mũi chân hơi chúi xuống đất để vào đúng phần hõm mông. Xong bài 3 mới nghỉ 90s!"
            ]
          }
        ]
      },
      {
        id: "fvip_d2",
        name: "Thứ 3: Thân Trên & Chỉnh Dáng (Trị Gù Lưng & Mỡ Nách)",
        workoutStyle: "circuit",
        circuitRounds: 3,
        circuitRestSec: 90,
        minCircuitRestSec: 60,
        estimatedMinutes: 30,
        exercises: [
          {
            id: "fvip_row",
            name: "1. Dumbbell Row (Lưng, Xô, Tay - Mỗi bên)",
            equipment: "dumbbell_single",
            trackingType: "circuit_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 12,
            minReps: 12,
            maxReps: 16,
            weight: 3,
            stepKg: 2,
            maxSafeWeight: 5,
            restSec: 0,
            tempo: "2-0-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Chống 1 tay 1 gối lên ghế, lưng thẳng phẳng. Kéo tạ 2-3kg về phía túi quần (không kéo lên ngực), ép bả vai ở đỉnh."
            ]
          },
          {
            id: "fvip_kneepu",
            name: "2. Knee Push-up (Chống đẩy quỳ gối trên thảm)",
            equipment: "bodyweight",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 10,
            minReps: 10,
            maxReps: 15,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 0,
            tempo: "3-0-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["horizontal_push"],
            cues: [
              "Quỳ gối trên thảm, gồng chặt cơ bụng, xuống chậm 3s ngực gần chạm sàn (nếu mỏi có thể nằm hẳn xuống thảm rồi đẩy lên)."
            ]
          },
          {
            id: "fvip_bpa",
            name: "3. Band Pull-Apart (Vai sau, Chữa mỏi cổ vai gáy)",
            equipment: "band",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 18,
            minReps: 15,
            maxReps: 22,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 90,
            tempo: "2-0-1-2",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Đứng thẳng cầm dây chun dài trước mặt, kéo căng sang 2 bên ngực, ép chặt 2 bả vai sau lưng giữ 2 giây chữa gù giáo viên. Xong bài 3 nghỉ 90s!"
            ]
          }
        ]
      },
      {
        id: "fvip_d3",
        name: "Thứ 4: Bụng & Tim Mạch (Cardio Core — Nghỉ Vòng 60s)",
        workoutStyle: "circuit",
        circuitRounds: 3,
        circuitRestSec: 60,
        minCircuitRestSec: 45,
        estimatedMinutes: 28,
        exercises: [
          {
            id: "fvip_stepup",
            name: "1. Step-ups Bước Bục 20cm (Tổng 2 chân)",
            equipment: "bodyweight",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 20,
            minReps: 20,
            maxReps: 28,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 0,
            tempo: "Nhịp đều",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["squat"],
            cues: [
              "10 lần mỗi chân (tổng 20). Bước lên ghế/bục 20cm đạp thẳng người lên, đổi chân liên tục, hít thở đều."
            ]
          },
          {
            id: "fvip_deadbug",
            name: "2. Dead Bug - Bọ Chết (Tổng 2 bên)",
            equipment: "bodyweight",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 12,
            minReps: 12,
            maxReps: 18,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 0,
            tempo: "3-1-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "6 lần mỗi bên (tổng 12). Dán chặt thắt lưng xuống thảm tuyệt đối, duỗi chéo tay chân và thở ra mạnh khi hạ chân."
            ]
          },
          {
            id: "fvip_plank",
            name: "3. Plank Cơ Lõi Toàn Diện",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            sets: 3,
            reps: 1,
            workSec: 35,
            maxWorkSec: 50,
            restSec: 60,
            weight: 0,
            tempo: "Tĩnh",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Chống khuỷu tay vuông góc sàn, gồng chặt bụng và mông thẳng như tấm ván, không để võng lưng dưới. Xong bài 3 nghỉ 60s!"
            ]
          }
        ]
      },
      {
        id: "fvip_d4",
        name: "Thứ 5: Mông & Đùi Sau (Đường Cong & Trị Đau Lưng)",
        workoutStyle: "circuit",
        circuitRounds: 3,
        circuitRestSec: 90,
        minCircuitRestSec: 60,
        estimatedMinutes: 30,
        exercises: [
          {
            id: "fvip_rdl",
            name: "1. Dumbbell RDL (Ghi mức tạ MỖI TAY)",
            equipment: "dumbbell_each",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 14,
            minReps: 12,
            maxReps: 18,
            weight: 3,
            stepKg: 2,
            maxSafeWeight: 5,
            restSec: 0,
            tempo: "3-0-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["hinge"],
            cues: [
              "Cầm tạ 2-3kg mỗi tay áp sát đùi, lưng thẳng ưỡn ngực, đẩy mông ra sau hết cỡ đến khi đùi sau căng như dây đàn rồi đứng lên."
            ]
          },
          {
            id: "fvip_clam",
            name: "2. Clamshells - Vỏ Sò Với Miniband (Mỗi bên)",
            equipment: "miniband",
            trackingType: "circuit_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 15,
            minReps: 15,
            maxReps: 20,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 0,
            tempo: "2-0-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Đeo Miniband trên gối, nằm nghiêng co 2 gối, gót chạm nhau. Mở gối trên lên trần như vỏ sò, giữ hông cố định trị đau lưng."
            ]
          },
          {
            id: "fvip_donkey",
            name: "3. Donkey Kick (Mông dưới - Mỗi bên)",
            equipment: "bodyweight",
            trackingType: "circuit_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 15,
            minReps: 15,
            maxReps: 20,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 90,
            tempo: "2-0-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Quỳ 2 tay 2 gối trên thảm, đẩy gót chân 1 bên hướng lên trần nhà siết mông 1s, không ưỡn võng thắt lưng. Xong bài 3 nghỉ 90s!"
            ]
          }
        ]
      },
      {
        id: "fvip_d5",
        name: "Thứ 6: Tổng Hợp Đốt Mỡ (Full Body Burn)",
        workoutStyle: "circuit",
        circuitRounds: 3,
        circuitRestSec: 90,
        minCircuitRestSec: 60,
        estimatedMinutes: 30,
        exercises: [
          {
            id: "fvip_thruster",
            name: "1. Dumbbell Thruster (Squat + Đẩy Vai)",
            equipment: "dumbbell_each",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 12,
            minReps: 12,
            maxReps: 15,
            weight: 2,
            stepKg: 1,
            maxSafeWeight: 5,
            restSec: 0,
            tempo: "2-0-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["squat"],
            cues: [
              "Cầm cặp tạ nhẹ 2-3kg/tay ngang vai: Squat xuống -> đứng lên mượn đà đẩy tạ qua đầu, hít thở sâu."
            ]
          },
          {
            id: "fvip_mc",
            name: "2. Mountain Climber (Chạy leo núi 30 giây)",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            sets: 3,
            reps: 1,
            workSec: 30,
            maxWorkSec: 45,
            restSec: 0,
            weight: 0,
            tempo: "Nhanh",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["wrist_load"],
            cues: [
              "Chống thẳng tay, co gối luân phiên về phía ngực liên tục trong 30s, giữ hông thấp không chổng mông."
            ]
          },
          {
            id: "fvip_birddog",
            name: "3. Bird Dog (Cân bằng & Thư giãn cột sống - Mỗi bên)",
            equipment: "bodyweight",
            trackingType: "circuit_reps",
            sets: 3,
            reps: 10,
            minReps: 10,
            maxReps: 14,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 90,
            tempo: "2-0-2-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: [
              "Quỳ 4 điểm, vươn thẳng tay trái lên trước + chân phải ra sau giữ 1s rồi đổi bên, mắt nhìn xuống thảm giữ cổ thẳng. Xong bài 3 nghỉ 90s!"
            ]
          }
        ]
      },
      {
        id: "fvip_d6",
        name: "Thứ 7: Giãn Cơ & Phục Hồi Yoga (15-20 phút)",
        workoutStyle: "straight",
        estimatedMinutes: 18,
        exercises: [
          {
            id: "fvip_child",
            name: "Tư Thế Em Bé (Child's Pose)",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            sets: 2,
            reps: 1,
            workSec: 60,
            maxWorkSec: 90,
            restSec: 20,
            transitionSec: 20,
            weight: 0,
            tempo: "Thở sâu",
            targetRir: 3,
            confirmNeeded: 3,
            jointTags: [],
            cues: [
              "Mông ngồi trên gót chân, vươn dài hai tay về trước, trán chạm thảm hít thở sâu 1 phút."
            ]
          },
          {
            id: "fvip_cobra",
            name: "Tư Thế Rắn Hổ Mang (Cobra)",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            sets: 2,
            reps: 1,
            workSec: 30,
            maxWorkSec: 45,
            restSec: 20,
            transitionSec: 20,
            weight: 0,
            tempo: "Thở sâu",
            targetRir: 3,
            confirmNeeded: 3,
            jointTags: [],
            cues: [
              "Nằm sấp chống tay đẩy ngực mở lên nhẹ nhàng, hông vẫn chạm thảm, mắt nhìn thẳng giữ 30 giây."
            ]
          },
          {
            id: "fvip_catcow",
            name: "Mèo - Bò (Cat-Cow Linh hoạt cột sống)",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 2,
            reps: 10,
            minReps: 10,
            maxReps: 15,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 20,
            transitionSec: 20,
            tempo: "3-1-3-1",
            targetRir: 3,
            confirmNeeded: 3,
            jointTags: [],
            cues: [
              "Quỳ 4 chân: thở ra cuộn tròn lưng lên trần nhà, hít vào hạ bụng mở ngực nhịp nhàng 10 lần."
            ]
          },
          {
            id: "fvip_twist",
            name: "Vặn Mình Thư Giãn (Spinal Twist - Từng bên 60s)",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            unilateral: true,
            switchSideSec: 10,
            sets: 2,
            reps: 1,
            workSec: 60,
            maxWorkSec: 60,
            restSec: 15,
            weight: 0,
            tempo: "Thở sâu",
            targetRir: 3,
            confirmNeeded: 3,
            jointTags: [],
            cues: [
              "Đồng hồ đếm đủ Trái 60s -> 10s đổi bên -> Phải 60s. Nằm ngửa co 1 gối vặn sang bên đối diện, dang 2 tay ngang vai, mắt nhìn ngược chiều chân."
            ]
          }
        ]
      }
    ]
  },
  {
    id: "male_home_foundation",
    templateVersion: 3,
    name: "Nam Tập Tại Nhà Cơ Bản -> Trung Cấp (4 Buổi Upper/Lower)",
    audience: "Nam mới tập hoặc trung cấp | Xà đơn, Chống đẩy, Tạ đơn | 40 phút/buổi",
    cycleWeeks: 4,
    deloadWeek: 4,
    deloadStrategy: "keep_weight_cut_volume",
    defaultStartWeek: 1,
    defaultStartDayIndex: 0,
    warmup: [
      "Xoay khớp toàn thân 2 phút + Scapular Push-up 10 cái + Dead Hang 20 giây."
    ],
    days: [
      {
        id: "mhf_d1",
        name: "Buổi 1: Thân Trên A (Kéo Xà & Chống Đẩy Chuẩn)",
        workoutStyle: "straight",
        estimatedMinutes: 40,
        exercises: [
          {
            id: "mhf_pu",
            name: "Pull-up / Negative Pull-up",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 3,
            reps: 6,
            minReps: 5,
            maxReps: 10,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 150,
            transitionSec: 90,
            tempo: "3-0-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["vertical_pull"],
            cues: ["Kéo ngực hướng về xà, hạ chậm 3 giây kiểm soát bả vai."]
          },
          {
            id: "mhf_push",
            name: "Push-up Chuẩn (Hoặc Kê Tay Cao)",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 15,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 120,
            transitionSec: 90,
            tempo: "2-0-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["horizontal_push"],
            cues: ["Khép khuỷu tay 45 độ, gồng bụng mông thẳng một đường."]
          },
          {
            id: "mhf_dbrow",
            name: "One-Arm Dumbbell Row (Mỗi bên)",
            equipment: "dumbbell_single",
            trackingType: "weighted_reps",
            unilateral: true,
            switchSideSec: 10,
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 12,
            weight: 5,
            stepKg: 2,
            maxSafeWeight: 16,
            restSec: 90,
            tempo: "2-0-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: ["Kéo tạ về hông, ép bả vai giữ 1s ở đỉnh."]
          }
        ]
      },
      {
        id: "mhf_d2",
        name: "Buổi 2: Thân Dưới A (Squat & Đùi Sau)",
        workoutStyle: "straight",
        estimatedMinutes: 38,
        exercises: [
          {
            id: "mhf_gob",
            name: "Goblet Squat",
            equipment: "dumbbell_single",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 12,
            weight: 8,
            stepKg: 2,
            maxSafeWeight: 20,
            restSec: 120,
            transitionSec: 120,
            tempo: "3-1-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["squat"],
            cues: ["Ôm tạ sát ngực, mở gối theo hướng mũi chân, xuống sâu lưng thẳng."]
          },
          {
            id: "mhf_rdl",
            name: "Dumbbell RDL (Mỗi tay)",
            equipment: "dumbbell_each",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 12,
            weight: 5,
            stepKg: 2,
            maxSafeWeight: 16,
            restSec: 120,
            transitionSec: 60,
            tempo: "3-0-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["hinge"],
            cues: ["Đẩy mông ra sau đóng cửa, tạ đi sát ống đồng."]
          },
          {
            id: "mhf_plank",
            name: "Plank Gồng Lõi",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            sets: 3,
            reps: 1,
            workSec: 40,
            maxWorkSec: 60,
            restSec: 60,
            weight: 0,
            tempo: "Tĩnh",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: ["Siết cứng cơ bụng và cơ mông suốt thời gian giữ."]
          }
        ]
      },
      {
        id: "mhf_d3",
        name: "Buổi 3: Thân Trên B (Vai, Tay & Lưng Giữa)",
        workoutStyle: "straight",
        estimatedMinutes: 40,
        exercises: [
          {
            id: "mhf_chin",
            name: "Chin-up / Inverted Row",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 3,
            reps: 8,
            minReps: 6,
            maxReps: 12,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 120,
            transitionSec: 90,
            tempo: "2-0-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: ["vertical_pull"],
            cues: ["Ngửa lòng bàn tay kéo ngực lên xà hoặc kéo Inverted Row."]
          },
          {
            id: "mhf_ohp",
            name: "Standing Dumbbell Overhead Press (Mỗi tay)",
            equipment: "dumbbell_each",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 12,
            weight: 5,
            stepKg: 2,
            maxSafeWeight: 14,
            restSec: 120,
            transitionSec: 60,
            tempo: "2-0-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: ["Gồng mông bụng không ưỡn thắt lưng khi đẩy tạ qua đầu."]
          },
          {
            id: "mhf_lat",
            name: "Dumbbell Lateral Raise (Mỗi tay)",
            equipment: "dumbbell_each",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 15,
            minReps: 12,
            maxReps: 18,
            weight: 3,
            stepKg: 1,
            maxSafeWeight: 7,
            restSec: 60,
            tempo: "2-0-1-1",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: ["Nâng ngang vai dẫn bằng khuỷu tay, không nhún cầu vai."]
          }
        ]
      },
      {
        id: "mhf_d4",
        name: "Buổi 4: Thân Dưới B (Chân Đơn & Bụng Dưới)",
        workoutStyle: "straight",
        estimatedMinutes: 38,
        exercises: [
          {
            id: "mhf_split",
            name: "Split Squat / Reverse Lunge (Tổng 2 tay)",
            equipment: "dumbbell_pair_total",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 10,
            minReps: 8,
            maxReps: 12,
            weight: 6,
            stepKg: 2,
            maxSafeWeight: 24,
            restSec: 120,
            transitionSec: 75,
            tempo: "3-0-1-0",
            targetRir: 2,
            confirmNeeded: 2,
            jointTags: ["squat"],
            cues: ["Bước lùi vững chãi, đạp gót chân trước đứng lên."]
          },
          {
            id: "mhf_bridge",
            name: "Glute Bridge Siết Đỉnh 2s",
            equipment: "single_weight",
            trackingType: "weighted_reps",
            sets: 3,
            reps: 15,
            minReps: 12,
            maxReps: 20,
            weight: 5,
            stepKg: 2,
            maxSafeWeight: 15,
            restSec: 60,
            transitionSec: 45,
            tempo: "2-0-1-2",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: ["Đẩy hông thẳng hàng đầu gối - vai, siết mông 2 giây."]
          },
          {
            id: "mhf_dbug",
            name: "Dead Bug Cơ Bản (Tổng 2 bên)",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 3,
            reps: 16,
            minReps: 12,
            maxReps: 20,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 60,
            tempo: "3-1-1-0",
            targetRir: 1,
            confirmNeeded: 2,
            jointTags: [],
            cues: ["Ép chặt lưng dưới xuống sàn suốt động tác."]
          }
        ]
      }
    ]
  },
  {
    id: "teacher_spine_mobility",
    templateVersion: 2,
    name: "Phục Hồi Cột Sống & Cổ Vai Gáy Giáo Viên (15 phút Không Tạ)",
    audience: "Giáo viên & Văn phòng | Giải nén lưng dưới, mở vai chống gù, giảm đau mỏi sau giờ đứng lớp",
    cycleWeeks: 1,
    deloadWeek: 0,
    deloadStrategy: "none",
    defaultStartWeek: 1,
    defaultStartDayIndex: 0,
    warmup: ["Hít thở bằng cơ hoành 5 nhịp sâu trước khi bắt đầu."],
    days: [
      {
        id: "tsm_d1",
        name: "Tổ Hợp Giải Nén Cột Sống & Mở Vai Hàng Ngày",
        workoutStyle: "straight",
        estimatedMinutes: 15,
        exercises: [
          {
            id: "tsm_hang",
            name: "Dead Hang Giải Nén Đốt Sống (Hoặc Child's Pose)",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            sets: 2,
            reps: 1,
            workSec: 30,
            maxWorkSec: 45,
            restSec: 30,
            transitionSec: 25,
            weight: 0,
            tempo: "Thả lỏng",
            targetRir: 3,
            confirmNeeded: 3,
            jointTags: [],
            cues: ["Treo xà thả lỏng thân dưới để trọng lực kéo giãn tự nhiên các đĩa đệm thắt lưng."]
          },
          {
            id: "tsm_catcow",
            name: "Cat-Cow & Mở Lồng Ngực (Chống gù bảng phấn)",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 2,
            reps: 12,
            minReps: 10,
            maxReps: 15,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 20,
            transitionSec: 20,
            tempo: "3-1-3-1",
            targetRir: 3,
            confirmNeeded: 3,
            jointTags: [],
            cues: ["Chuyển động từng đốt sống chậm theo nhịp hít thở sâu."]
          },
          {
            id: "tsm_birddog",
            name: "Bird Dog Ổn Định Cột Sống (Mỗi bên)",
            equipment: "bodyweight",
            trackingType: "bw_reps",
            sets: 2,
            reps: 10,
            minReps: 10,
            maxReps: 12,
            weight: 0,
            stepKg: 0,
            maxSafeWeight: 0,
            restSec: 30,
            transitionSec: 20,
            tempo: "2-0-2-1",
            targetRir: 2,
            confirmNeeded: 3,
            jointTags: [],
            cues: ["Vươn dài tay chân đối diện không để xoay lệch khung chậu."]
          },
          {
            id: "tsm_fig4",
            name: "Giãn Cơ Hình Lê Figure-4 (Từng bên 45s)",
            equipment: "bodyweight",
            trackingType: "timed_hold",
            unilateral: true,
            switchSideSec: 10,
            sets: 2,
            reps: 1,
            workSec: 45,
            maxWorkSec: 60,
            restSec: 15,
            weight: 0,
            tempo: "Thở sâu",
            targetRir: 3,
            confirmNeeded: 3,
            jointTags: [],
            cues: ["Đồng hồ đếm đủ Trái 45s -> 10s đổi chân -> Phải 45s. Nằm ngửa gác cổ chân lên gối đối diện, kéo nhẹ về ngực giải tỏa căng lưng dưới."]
          }
        ]
      }
    ]
  }
];
