# Đưa lên BNB testnet

Bản tiếng Anh: [DEPLOY.md](DEPLOY.md).

1. Tạo ví mới cho dự án này. Lấy 0,05 tBNB ở [faucet của BNB Chain](https://www.bnbchain.org/en/testnet-faucet).
2. Vào [Vercel](https://vercel.com/new), chọn repo GitHub này rồi bấm Deploy. Chưa cần điền gì.
3. Mở `/deploy` trên trang vừa tạo, kết nối ví và ký ba lần.
4. Bấm "Chép các dòng này". Trong Vercel, mở Settings, Environment Variables, dán cả ba dòng vào ô đầu tiên.
5. Vào Deployments, deploy lại bản mới nhất. Trang chủ giờ hiện khung tạo đợt gọi vốn.
6. Tạo một đợt, thêm địa chỉ của nó vào biến `NEXT_PUBLIC_DEMO_LAUNCHER` rồi deploy lại lần nữa. Giám khảo sẽ thấy link tới nó ở trang chủ.

Giữ kín `MAP_SECRET`. Ai có nó đều đọc được mọi bản đồ. Nếu đổi nó, các lượt đào ở đợt cũ sẽ không chứng minh được nữa.
