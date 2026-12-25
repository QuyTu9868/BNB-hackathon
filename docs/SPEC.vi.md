# Đảo kho báu kín: đặc tả

Bài dự thi BNB Privacy Hackathon, track Flap. Bản tiếng Anh: [SPEC.md](SPEC.md).

**Một câu:** token lên sàn trên Flap, thuế giao dịch chảy vào rương kho báu, và người góp vốn đào trên một bản đồ không ai đọc được on-chain.

## Demo, một ví

1. Tự lấy USD thử nghiệm miễn phí.
2. Góp vốn. Đủ mục tiêu thì token lên sàn.
3. Giao dịch một chút để thuế chảy vào rương.
4. Mở đảo. Bản đồ 8x8 hiện ra.
5. Đào một ô: trượt. Đào ô khác: trúng. 10% rương về ví.

## Cách hoạt động

- Trước khi gọi vốn, người tạo công bố `commit = Poseidon(secret)`.
- Sau khi token lên sàn, mã hash của một block sau đó trở thành `seed`.
- Một ô có kho báu khi 3 bit cuối của `Poseidon(secret, seed, cell)` bằng 0, trung bình 1 trên 8 ô.
- Đào cần hai giao dịch. `dig` giữ ô, sau đó `settle` mang bằng chứng ZK về thứ nằm trong ô.
- Máy chủ bản đồ chỉ chứng minh một ô khi chuỗi cho thấy ô đó đã có lượt đào, nằm sâu vài block. Máy chủ giữ một secret, và secret bản đồ của mỗi đợt được suy ra từ nó.
- Mỗi vòng có 32 lượt đào, chia theo tỉ lệ góp vốn. Vòng mới có bản đồ mới.

## Cái gì được giấu

| | Người xem on-chain | Máy chủ bản đồ |
|---|---|---|
| Ô chưa ai đào | không thấy | biết |
| Kết quả ô đã đào | công khai | biết |
| Ai đào, thắng bao nhiêu | công khai | biết |

## Giới hạn đã biết

- **Máy chủ biết bản đồ.** Người giữ secret có thể mách bạn mình chỗ đào. Commit và seed ngăn họ chọn bản đồ, không ngăn họ đọc bản đồ.
- **Seed là hash của block.** Validator của block đó có một chút ảnh hưởng. Hash chỉ đọc được trong 256 block. Nếu không ai mở đảo trong thời gian đó, hệ thống chọn block mới.
- **Trusted setup do một người làm.** Đủ cho demo testnet. Tiền thật cần nhiều bên cùng làm.
- **Chưa audit.** Giải thưởng có yếu tố may rủi, nên dùng tiền thật cần tư vấn pháp lý.
- Quá 10 phút không có câu trả lời thì ai cũng đóng được lượt đào. Không trả thưởng và không hoàn lượt, nên giấu một lần trượt không được gì. Máy chủ có thể không trả lời người đào.

## Trạng thái

- [x] Mạch ZK và bộ tạo bằng chứng
- [x] Contract, đã test bằng một ví với Portal thật của Flap trên bản sao BNB testnet
- [x] Máy chủ bản đồ và trang web, đã test bằng trình duyệt trên bản sao BNB testnet
- [ ] Deploy lên BNB testnet
- [x] Video, bài X và mô tả dự án
- [ ] Nộp bài
