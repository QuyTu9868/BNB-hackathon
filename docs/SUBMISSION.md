# Submission pack

Each text is in English, with a Vietnamese translation below it. Replace `[SITE]` and `[VIDEO]` with your links.

## Tagline

Launch a token on Flap and bury its trade tax on a map nobody can read on-chain.

> Ra mắt token trên Flap và chôn thuế giao dịch của nó trên một bản đồ không ai đọc được on-chain.

## Project description

Hidden Treasure is a game built into a token launch. A token launches through Flap Pool Launch, its trade tax fills a chest, and the people who backed the launch dig for that chest on an 8x8 map. About 1 cell in 8 holds treasure, and each hit pays 10% of the chest.

**How it uses Flap.** We wrote a Launcher and a paired Vault. The Launcher raises test USD and calls the Flap Portal in the same transaction that meets the target. The token carries a 3% buy tax and a 5% sell tax, and all of it goes to the Vault.

**What is private.** Cells nobody has dug. The creator commits to a secret before the raise, and a block hash taken after launch is mixed in, so the creator can't pick where treasure lands. Each dig is answered with a Groth16 proof that shows one cell and says nothing about the others. The contract checks the proof before it pays.

**What is not private.** Dug cells, diggers and prizes are public. Whoever runs the map server can read the map, and could tell a friend. If the server stays silent for 10 minutes, the dig pays as a hit, so nobody's prize gets stuck.

**Status.** Unaudited testnet prototype with a one-person trusted setup. The full flow works with one wallet and is covered by contract, circuit and browser tests.

> Hidden Treasure là một trò chơi gắn vào đợt ra mắt token. Token ra mắt qua Flap Pool Launch, thuế giao dịch chảy vào rương, và những người góp vốn đào tìm rương đó trên bản đồ 8x8. Khoảng 8 ô có 1 ô kho báu, mỗi lần trúng trả 10% rương.
>
> **Dùng Flap thế nào.** Chúng tôi viết một Launcher và một Vault đi cặp. Launcher gọi vốn bằng USD thử nghiệm và gọi Portal của Flap ngay trong giao dịch chạm mục tiêu. Token có thuế mua 3% và thuế bán 5%, toàn bộ về Vault.
>
> **Cái gì được giấu.** Những ô chưa ai đào. Người tạo cam kết một secret trước khi gọi vốn, rồi trộn với hash của một block sau khi ra mắt, nên người tạo không chọn được chỗ đặt kho báu. Mỗi lượt đào được trả lời bằng một bằng chứng Groth16, cho thấy một ô và không nói gì về các ô khác. Contract kiểm tra bằng chứng rồi mới trả thưởng.
>
> **Cái gì không được giấu.** Ô đã đào, người đào và tiền thưởng là công khai. Người vận hành máy chủ bản đồ đọc được bản đồ và có thể mách bạn mình. Nếu máy chủ im lặng 10 phút, lượt đào được trả như một lần trúng, nên không ai bị kẹt thưởng.
>
> **Trạng thái.** Bản thử trên testnet, chưa audit, trusted setup do một người làm. Toàn bộ luồng chạy được bằng một ví và có test cho contract, mạch ZK và trình duyệt.

## X post

I built a token launch where the trade tax is buried treasure.

The token launches on Flap. Buys pay 3%, sells pay 5%, and all of it drops into a chest. If you backed the launch, you get to dig for it on an 8x8 map.

The map isn't on-chain, so nobody can read it there. Each dig comes back with a zero-knowledge proof for that one cell. Hit treasure and 10% of the chest lands in your wallet.

One thing I can't hide yet: whoever runs the map server can see the map. That's the next problem to solve.

Testnet only, unaudited. Built for the BNB Privacy Hackathon.

Try it: [SITE]

> Mình làm một đợt ra mắt token mà thuế giao dịch là kho báu bị chôn.
>
> Token ra mắt trên Flap. Mua chịu 3%, bán chịu 5%, tất cả rơi vào một cái rương. Nếu bạn góp vốn, bạn được đào tìm nó trên bản đồ 8x8.
>
> Bản đồ không nằm on-chain nên không ai đọc được ở đó. Mỗi lượt đào trả về một bằng chứng ZK cho đúng ô đó. Trúng kho báu thì 10% rương về ví bạn.
>
> Có một thứ mình chưa giấu được: người chạy máy chủ bản đồ nhìn thấy bản đồ. Đó là bài toán tiếp theo.
>
> Chỉ testnet, chưa audit. Làm cho BNB Privacy Hackathon.
>
> Thử ở đây: [SITE]

Attach the video to the post. Add the official Flap and BNB Chain handles yourself after checking them on X.

> Đính kèm video vào bài. Tự thêm tài khoản chính thức của Flap và BNB Chain sau khi kiểm tra trên X.

## Video

[docs/media/hidden-treasure-pitch.mp4](media/hidden-treasure-pitch.mp4), 70 seconds, captions and music, no voice. The app footage was recorded on a local copy of BNB testnet, and the video says so.

> Dài 70 giây, có chữ và nhạc, không có giọng đọc. Cảnh quay ứng dụng ghi trên bản sao BNB testnet chạy tại máy, và video có ghi rõ điều đó.

If you want to add your own voice, this script fits the timing:

| Time | English | Tiếng Việt |
|---|---|---|
| 0:00 | Everything on-chain is public. This map stays off it. | Mọi thứ on-chain đều công khai. Bản đồ này thì nằm ngoài. |
| 0:04 | A token launches on Flap, and its trade tax fills a chest. Backers dig for it. | Token ra mắt trên Flap, thuế giao dịch chảy vào rương. Người góp vốn đào tìm nó. |
| 0:10 | I start a launch, back it, and the token goes live. | Tôi mở gọi vốn, góp đủ, và token ra mắt. |
| 0:19 | A few trades, and the tax lands in the chest. | Vài lần mua bán, thuế rơi vào rương. |
| 0:28 | Now a new block draws the map. | Giờ một block mới vẽ ra bản đồ. |
| 0:31 | I dig A1. Nothing. I dig H1, and that's treasure. | Tôi đào A1. Không có gì. Tôi đào H1, và trúng kho báu. |
| 0:44 | The secret is locked before the raise. A later block shuffles the map. Each dig gets a proof of one cell only. | Secret bị khóa trước khi gọi vốn. Một block sau đó xáo bản đồ. Mỗi lượt đào nhận bằng chứng của đúng một ô. |
| 0:57 | The server's operator can read the map, but can't change it. If the server goes silent, your dig pays as a hit. | Người chạy máy chủ đọc được bản đồ nhưng không đổi được. Máy chủ im lặng thì lượt đào của bạn tính là trúng. |
| 1:04 | Hidden Treasure, on Flap. | Hidden Treasure, trên Flap. |

## Checklist

Deadline: 15 January 2027, 23:59 UTC (06:59 on 16 January in Vietnam).

> Hạn nộp: 23:59 UTC ngày 15/1/2027, tức 06:59 ngày 16/1 giờ Việt Nam.

- [ ] Site live, following [DEPLOY.md](DEPLOY.md) / Đưa web lên mạng
- [ ] Video uploaded, link opens in a private window / Tải video lên, mở thử link ở cửa sổ ẩn danh
- [ ] X post published with the video / Đăng bài X kèm video
- [ ] HackQuest form: repository, site, video and X links, track set to Flap / Điền form HackQuest, chọn track Flap
