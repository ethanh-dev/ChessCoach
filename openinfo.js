// 開局的中文名稱和想法。鍵是 lichess chess-openings 的英文名稱；「家族:變例」是變例的說明
const T = `
Sicilian Defense|西西里防禦|黑方用 c5 從側面爭中心，不跟白方對稱。白方通常走 Nf3、d4 打開中心，靠出子快進攻；黑方用半開放的 c 線反擊，局面不平衡，雙方都有贏棋機會。
Ruy Lopez|西班牙開局|白方用 Bb5 攻擊保護 e5 的馬，慢慢加壓中心。白方想走 c3、d4 建立兵中心；黑方常用 a6、b5 把象趕走，再穩住 e5。
French Defense|法蘭西防禦|黑方用 e6 準備 d5 挑戰中心，陣形結實。代價是 c8 的象被自己的兵擋住。黑方常用 c5 打擊白方的兵鏈；白方在王翼空間較大。
Queen's Gambit Declined|后翼棄兵拒吃|黑方不吃 c4 的兵。最常見是用 e6 守住 d5，陣形穩，但 c8 的象較難出來。白方常用 Bg5 牽制，或換掉 d5 的兵再進攻后翼。
Italian Game|義大利開局|白方把象放到 c4，瞄準 f7 這個最弱的兵。白方可以走 c3、d4 打開中心，或用 d3 慢慢來；黑方要快點易位，留意 f7。
English Opening|英國式開局|白方用 c4 從側面控制 d5，先不推中心兵。常把象放到 g2，之後可以轉成很多別的開局，重點在布局順序和長期壓力。
King's Gambit Accepted|王翼棄兵接受|黑方吃掉 f4 的兵。白方得到中心和 f 線的攻勢，但王也比較不安全。黑方想保住多的兵，或還兵換取出子。
King's Gambit Declined|王翼棄兵拒吃|黑方不吃 f4 的兵，常用 Bc5 盯住 g1 的斜線，讓白方不容易王翼易位，或用 d5 在中心反擊。
King's Gambit|王翼棄兵|白方用 f4 送一個兵，想拉開 e5 的兵、佔住中心，並打開 f 線進攻。很鋒利，但自己的王也會變弱。
King's Indian Defense|王翼印度防禦|黑方讓白方先佔中心，把象放到 g7、王翼易位後，再用 e5 或 c5 反擊。白方往后翼推進，黑方往王翼進攻，常是互相搶速度。
Caro-Kann Defense|卡羅康防禦|黑方用 c6 支持 d5，跟法蘭西很像，但 c8 的象出得來。陣形結實、弱點少，適合想穩穩下的人。
Nimzo-Indian Defense|尼姆佐印度防禦|黑方用 Bb4 牽制 c3 的馬，不讓白方輕鬆走 e4。黑方常用象換馬，讓白方留下疊兵；白方則換到雙象。
Queen's Pawn Game|后兵開局|白方第一步走 d4 佔中心。接 c4 就是后翼棄兵；不走 c4 的話，常用倫敦、科勒這類固定陣形。
Semi-Slav Defense|半斯拉夫防禦|黑方同時走 c6 和 e6 守住 d5，非常結實，也留著吃 c4 後用 b5 守住兵的機會。有些變化很複雜。
Dutch Defense|荷蘭防禦|黑方用 f5 控制 e4，想在王翼進攻。代價是自己的王翼變弱，白方常把象放到 g2 來對付。
Benoni Defense|別諾尼防禦|黑方用 c5 逼白方推到 d5，之後常走 e6 換兵。黑方有后翼的多兵和 g7 的長斜線，白方有中心和空間。
Queen's Gambit Accepted|后翼棄兵接受|黑方吃掉 c4 的兵，先放棄中心，換取順利出子。白方會很快吃回來；黑方通常用 c5 反擊，不要死守那個兵。
Grünfeld Defense|格林菲爾德防禦|黑方讓白方建立大中心，再用 c5 和 g7 的象攻擊它。關鍵是白方的中心兵到底是強是弱。
Queen's Indian Defense|后翼印度防禦|黑方用 b6 把象放到 b7，控制 e4。穩健，重點在搶 e4 這個格子。
Alekhine Defense|阿廖欣防禦|黑方用馬引誘白方的兵一直往前追，再回頭攻擊這個拉太長的中心。白方空間大，但兵要守得住。
Scotch Game|蘇格蘭開局|白方馬上用 d4 打開中心，換掉一對兵後，馬站在 d4。局面開放、出子快。黑方常用 Bc5 或 Nf6 攻擊 d4 和 e4。
Indian Defense|印度防禦|黑方對 d4 走 Nf6，先控制 e4，不急著表態。之後可以轉成王翼印度、尼姆佐印度等很多開局。
Slav Defense|斯拉夫防禦|黑方用 c6 守住 d5，c8 的象還走得出來。比后翼棄兵拒吃更靈活，黑方也可能真的吃掉 c4 的兵。
Petrov's Defense|彼得羅夫防禦|又叫俄羅斯防禦。黑方不守 e5，反過來攻擊 e4，局面對稱又穩。小心不要馬上跟著吃：白方走 Nxe5 後，黑方要先 d6 趕馬。
Four Knights Game|四馬開局|雙方四隻馬都先出來，對稱又穩健。白方常接 Bb5 或 d4；很適合用來學基本的出子原則。
Zukertort Opening|祖克托開局|白方第一步走 Nf3，控制 e5 和 d4，先不透露計畫，之後可以轉成很多開局。
Scandinavian Defense|斯堪地那維亞防禦|黑方第一步就用 d5 打擊 e4。用后吃回來會被 Nc3 趕走、多花一步，但局面簡單、好記。
Philidor Defense|菲利多爾防禦|黑方用 d6 守住 e5，結實但有點被動，f8 的象被自己的兵擋住。白方常馬上走 d4 搶中心空間。
Réti Opening|列蒂開局|白方用 Nf3 和 c4 從遠處攻擊 d5，常把象放到 g2，讓黑方先佔中心，再慢慢削弱它。
Nimzowitsch Defense|尼姆佐維奇防禦|黑方用 Nc6 應付 e4，準備 d5 或 e5。比較少見，白方可以安心用 d4 佔中心。
Vienna Game|維也納開局|白方先走 Nc3 保護 e4，留著 f4 推進的機會。可以下得很穩，也可以像王翼棄兵那樣進攻。
Vienna Gambit|維也納棄兵|黑方先走了 Nc6，沒有馬可以攻擊 e4，所以白方的 f4 可以直接吃：exf4 是黑方最好的回應。這時用 d5 反擊反而不好。
Bishop's Opening|出象開局|白方第二步就把象放到 c4，瞄準 f7，先不出馬。常轉成義大利或維也納開局。
Modern Defense|現代防禦|黑方先走 g6、Bg7，讓白方佔滿中心，再從側面用 c5 或 e5 攻擊。靈活，但空間小，容易被壓住。
King's Pawn Game|王兵開局|白方走 e4：佔中心，也讓象和后出得來。雙方都要快點出子和易位。
King's Pawn Opening|王兵開局|雙方走 e4、e5 後，白方第二步走 b3 或早早動后，不走常見的 Nf3。少見，黑方正常出子就很好。
King's Knight Opening|王翼出馬開局|白方用 Nf3 出馬，同時攻擊 e5 的兵，是 e4 e5 之後最自然的一步。
Van Geet Opening|范吉特開局|白方第一步走 Nc3，控制 e4 和 d5。少見，常會轉成其他開局。
Pterodactyl Defense|翼龍防禦|黑方用 g6、Bg7 加上 c5，再配合 Qa5 之類的走法，從側面攻擊中心。少見，但有些陷阱。
Catalan Opening|加泰隆尼亞開局|白方把后翼棄兵和 g3、Bg2 合在一起。g2 的象沿長斜線壓住后翼，黑方就算吃了 c4，也常守不住。
Pirc Defense|皮爾茨防禦|黑方用 d6、Nf6、g6 讓白方佔中心，之後再反擊。白方可以用 f4 或 Be3、Qd2 直接進攻。
Bird Opening|伯德開局|白方第一步走 f4，控制 e5。像是白方的荷蘭防禦；王翼會變弱，要小心黑方的 e5 棄兵。
Tarrasch Defense|塔拉什防禦|黑方早早走 c5 搶空間，願意留下一個孤兵，換取活躍的子。白方的目標是封住並攻擊 d5 的孤兵。
Polish Opening|波蘭開局|白方第一步走 b4，搶后翼空間，再把象放到 b2。又叫紅毛猩猩開局，少見但能下。
Neo-Grünfeld Defense|新格林菲爾德防禦|白方先走 g3 或 f3，不急著出 c3 的馬，黑方照樣用 d5 打擊中心。常比一般的格林菲爾德平穩。
Blackmar-Diemer Gambit Accepted|布萊克馬爾-迪默棄兵接受|黑方吃下白方送的兵。白方用打開的 f 線和領先的出子進攻；黑方只要小心出子，理論上比較好。
Blackmar-Diemer Gambit Declined|布萊克馬爾-迪默棄兵拒吃|黑方不吃 f3 的兵，改走 e6、Bf5、c5 之類的走法，不讓白方順利打開 f 線。
Blackmar-Diemer Gambit|布萊克馬爾-迪默棄兵|白方用 e4 送一個中心兵，再走 f3，想打開 f 線快速進攻。黑方小心應對會比較好，但一不注意就會被將死。
Bogo-Indian Defense|博戈印度防禦|黑方用 Bb4 將軍，換掉一對象或打亂白方出子，之後穩穩易位。
King's Indian Attack|王翼印度攻擊|白方不管黑方走什麼，都用 Nf3、g3、Bg2、易位、d3、e4 這個固定陣形，之後推 e5 往王翼進攻。
Hungarian Opening|匈牙利開局|白方第一步走 g3，準備 Bg2。很靈活，之後可以轉成英國式或王翼印度攻擊。
Grob Opening|格羅布開局|白方第一步走 g4。會削弱自己的王翼，黑方用 d5 佔中心就很舒服；要小心 Bg2 之後對 d5、b7 的攻擊。
Nimzo-Larsen Attack|尼姆佐拉森攻擊|白方第一步走 b3，把象放到 b2，從遠處盯著 e5。黑方通常直接佔中心。
Center Game|中心開局|白方第二步就用 d4 換兵。用后吃回來會被 Nc6 趕走，所以黑方出子很輕鬆。
Center Game Accepted|中心開局接受|黑方吃掉 d4 的兵。白方用后吃回來會被 Nc6 追著跑，黑方出子輕鬆。
Latvian Gambit|拉脫維亞棄兵|黑方第二步就走 f5，非常冒險。白方用 Nxe5 吃兵並保持冷靜，通常會佔優勢。
Latvian Gambit Accepted|拉脫維亞棄兵接受|白方吃掉 f5 的兵。黑方通常用 e5-e4 趕走 f3 的馬，換取空間；白方多一個兵，但出子要小心。
Ponziani Opening|龐齊亞尼開局|白方先走 c3 準備 d4。黑方馬上用 Nf6 或 d5 反擊就能站穩。
Old Indian Defense|老式印度防禦|黑方用 d6、e5，把象放在 e7。比王翼印度保守，結實但空間較小。
Rat Defense|老鼠防禦|黑方第一步走 d6，之後看情況轉成皮爾茨、菲利多爾等開局。
Trompowsky Attack|特洛波夫斯基攻擊|白方第二步就走 Bg5，想換掉 f6 的馬、弄亂黑方的兵。可以避開很多印度防禦的理論。
Benko Gambit|班科棄兵|黑方用 b5 送一個兵，換取打開的 a、b 線和 g7 的長斜線，對白方后翼有長期壓力。
Benko Gambit Accepted|班科棄兵接受|白方收下兵。黑方用 a、b 兩條線和 g7 的象持續施壓；白方要慢慢鞏固，再推進多出來的兵。
Benko Gambit Declined|班科棄兵拒吃|白方不吃 b5 的兵，改走 Nf3、a4 之類的走法，避開黑方在 a、b 線的壓力，保持中心優勢。
Kádas Opening|卡達斯開局|白方第一步走 h4。對中心沒有幫助，黑方正常佔中心、出子就好。
Englund Gambit|恩格倫棄兵|黑方對 d4 走 e5 送一個兵，想設陷阱。白方吃掉後小心應付 Qe7、Qb4+ 就會比較好。
Englund Gambit Declined|恩格倫棄兵拒吃|白方不吃 e5 的兵，走法比較平穩，不過其實吃掉才能得到最大優勢。
Richter-Veresov Attack|里希特韋列索夫攻擊|白方用 Nc3 和 Bg5 盯住 d5，準備 e4。c 兵被馬擋住，跟一般的后兵開局不同。
Owen Defense|歐文防禦|黑方對 e4 走 b6，把象放到 b7 攻擊 e4。白方可以用 d4、Bd3 穩穩佔住中心。
Ware Opening|韋爾開局|白方第一步走 a4。對中心沒有幫助，黑方正常佔中心就好。
English Defense|英國防禦|黑方用 b6、Bb7 對付 d4、c4，讓白方佔中心，再用 f5 或 Bb4 攻擊它。
Torre Attack|托雷攻擊|白方用 Nf3 加 Bg5 盯住 f6 的馬，黑方走了 e6 就會被牽制。之後走 e3、Nbd2、c3，陣形簡單又固定。
Three Knights Opening|三馬開局|白方兩隻馬都出來，黑方只出了 c6 的馬。黑方接 Nf6 就變成四馬開局。
Rubinstein Opening|魯賓斯坦開局|白方用 d4、Nf3、e3、Bd3、b3 的穩健陣形，之後把馬放到 e5，準備往王翼進攻。
Lion Defense|獅子防禦|黑方用 d6、Nf6、Nbd7、e5 的結實陣形，之後常在王翼推兵進攻。
Danish Gambit|丹麥棄兵|白方用 d4、c3 送出一到兩個兵，換取兩隻象瞄準黑方王翼。黑方還一個兵、走 d5 就能化解大部分攻勢。
Danish Gambit Accepted|丹麥棄兵接受|黑方收下棄兵。白方兩隻象會很有力；黑方最好用 d5 還兵，趕快出子。
Danish Gambit Declined|丹麥棄兵拒吃|黑方不貪吃，通常用 d5 在中心反擊，局面平穩。
Barnes Opening|巴恩斯開局|白方第一步走 f3。佔住馬最好的位置，又讓自己的王變弱；要特別小心黑方的 Qh4+。
Van't Kruijs Opening|范特克魯伊斯開局|白方第一步走 e3。安全但保守，之後可以轉成其他開局。
Borg Defense|博格防禦|黑方第一步就走 g5，會嚴重削弱王翼，白方正常佔中心就很好。
St. George Defense|聖喬治防禦|黑方對 e4 走 a6，再走 b5、Bb7。白方得到中心；邁爾斯曾用它贏過世界冠軍卡爾波夫。
Sodium Attack|鈉攻擊|白方第一步走 Na3。馬在邊線作用小，黑方正常佔中心就好。
Mikenas Defense|米肯納斯防禦|黑方對 d4 走 Nc6，準備 e5。白方可以用 d5 趕馬，爭取空間。
Mieses Opening|米澤斯開局|白方第一步走 d3。安全但保守，常轉成王翼印度攻擊。
London System|倫敦系統|白方用 d4、Bf4、e3、c3 的固定陣形，象先出到兵鏈外面。好學、結實，之後常把馬放到 e5 進攻王翼。
Elephant Gambit|大象棄兵|黑方第二步走 d5 送一個兵。白方吃掉並穩穩出子就會佔優勢。
Rapport-Jobava System|拉波爾約巴瓦系統|白方用 Nc3 加 Bf4，比倫敦系統更有攻擊性。常見的威脅是 Nb5，盯著 c7。
Portuguese Opening|葡萄牙開局|白方第二步就把象放到 b5，還沒出馬。黑方可以用 c6 趕象，順便準備 d5。
Colle System|科勒系統|白方用 d4、Nf3、e3、Bd3 的固定陣形，再推 e4 打開中心，往王翼進攻。c1 的象一開始會被關住。
Blumenfeld Countergambit|布盧門菲爾德反棄兵|黑方用 b5 送一個兵，換取強大的中心兵和 b7 的長斜線。
Blumenfeld Countergambit Accepted|布盧門菲爾德反棄兵接受|白方收下棄兵。黑方用 d5 建立大中心，往王翼發展攻勢。
Amar Opening|阿瑪爾開局|白方第一步走 Nh3。馬在邊線作用小，黑方正常佔中心就好。
Zukertort Defense|祖克托防禦|黑方對 Nf3 走 Nh6 或 Na6。馬在邊線作用小，白方正常佔中心就好。
Ware Defense|韋爾防禦|黑方第一步走 a5。對中心沒有幫助，白方正常佔中心就好。
Slav Indian|斯拉夫印度|黑方用 Nf6 加 c6，準備 d5，常轉成斯拉夫防禦。
Pseudo Queen's Indian Defense|類后翼印度防禦|黑方用 b6、Bb7 控制 e4，但白方還沒走 c4。
Polish Defense|波蘭防禦|黑方早早走 b5 搶后翼空間，再把象放到 b7。白方可以用中心來壓制。
Mexican Defense|墨西哥防禦|黑方兩隻馬都先出來，再用 e5 打擊中心。又叫黑馬探戈。
Marienbad System|馬里安巴德系統|黑方用 b6、Bb7 之後接 c5，從側面打擊白方的 d4。
Kangaroo Defense|袋鼠防禦|黑方早早用 Bb4 將軍，還沒出 Nf6。常轉成博戈印度或荷蘭防禦。
Horwitz Defense|霍維茨防禦|黑方對 d4 走 e6，很靈活，可以轉成法蘭西、荷蘭或后翼棄兵。
Hippopotamus Defense|河馬防禦|黑方第一步走 Nh6，之後把兵大多放在第六橫線、象放到 g7 和 b7，縮起來等白方先衝。空間很小，新手不容易下好。
Goldsmith Defense|金匠防禦|黑方對 e4 走 h5。對中心沒有幫助，白方用 d4 佔中心就很好。
Formation|陣形|這是一種兵和子的擺法，雙方用不同順序都可能走到。
English Orangutan|英國式紅毛猩猩|白方把 c4 和 b4 放在一起，搶后翼空間，象放到 b2。
Clemenz Opening|克萊門茨開局|白方第一步走 h3。安全但沒有爭中心，黑方正常佔中心就好。
Carr Defense|卡爾防禦|黑方第一步走 h6。對中心沒有幫助，白方用 e4、d4 佔中心就很好。
Anderssen's Opening|安德森開局|白方第一步走 a3。等於讓黑方先走，常變成顏色對調的開局。
Amazon Attack|亞馬遜攻擊|白方早早把后走到 d3，準備 e4。后出得早，要小心被追趕。
Zaire Defense|薩伊防禦|黑方連續用馬引誘白方推兵，再退回來。非常少見，白方空間大很多。
Yusupov-Rubinstein System|尤蘇波夫魯賓斯坦系統|白方用 e3、Bd3 穩穩出子、快易位，之後再決定中心怎麼打開。
Wade Defense|韋德防禦|黑方用 d6 加 Bg4 盯住 f3 的馬，準備拿象換它。靈活，可以轉成皮爾茨或菲利多爾。
Vulture Defense|禿鷹防禦|黑方把馬跳到 e4，讓白方來趕。馬站得前面，但也容易成為目標。
Valencia Opening|瓦倫西亞開局|白方用 d3、Nd2 保守出子，之後再決定中心。
Semi-Slav Defense Accepted|半斯拉夫防禦接受|黑方吃掉 c4 的兵，準備用 b5 守住它；白方用中心空間補償。
Saragossa Opening|薩拉戈薩開局|白方第一步走 c3，準備 d4。穩，但比較慢。
Robatsch Defense|羅巴奇防禦|就是現代防禦的早期名稱：黑方先走 g6、Bg7，再從側面攻擊中心。
Queen's Pawn|后兵開局|白方走 d4 佔中心，之後有很多不同的出子方法。
Queen's Indian Accelerated|加速后翼印度|黑方更早走 b6，把象放到 b7 控制 e4。
Queen's Gambit|后翼棄兵|白方用 c4 送一個側翼兵，想把 d5 引開、佔住中心。其實黑方吃了也很難守住，所以不算真的棄兵。
Paleface Attack|白臉攻擊|白方用 f3 支持 e4，想馬上佔滿中心，常轉成布萊克馬爾-迪默棄兵。
Montevideo Defense|蒙特維多防禦|黑方的馬被 d5 趕走後退回 b8。白方空間大，但黑方還沒有弱點。
Lemming Defense|旅鼠防禦|黑方對 e4 走 Na6。馬在邊線作用小，白方佔中心就很好。
Lasker Simul Special|拉斯克車輪戰走法|白方走 g3，黑方馬上用 h5 想打開 h 線。攻勢來得太早，白方正常佔中心就好。
Irish Gambit|愛爾蘭棄兵|白方用馬吃 e5，等於用一隻馬換一個兵，想靠大中心彌補。理論上不划算。
Gunderam Defense|貢德拉姆防禦|黑方用 Qe7 守住 e5，但后擋住了自己的象，出子比較慢。
Global Opening|全球開局|白方用 h3、a3 兩步小棋讓黑方佔中心，等於顏色對調。黑方正常出子就好。
Fried Fox Defense|炸狐狸防禦|黑方早早把王走到 f7，不能再易位。白方佔中心後可以直接進攻。
East Indian Defense|東印度防禦|白方用 Nf3 代替 c4 對付 g6，保留很多選擇，常轉成王翼印度。
Döry Defense|多里防禦|黑方把馬跳到 e4，配合 b6 或 f5 控制這個格子。
Duras Gambit|杜拉斯棄兵|黑方對 e4 走 f5 送兵，很冒險。白方直接吃掉就佔優，之後常有 Qh5+ 將軍的機會。
Dresden Opening|德勒斯登開局|白方出馬後走 c4，牢牢控制 d5，但 d4 會變弱，黑方的馬可以跳進去。
Czech Defense|捷克防禦|黑方用 d6、c6 的小中心，陣形結實，之後再用 e5 或 Qa5 反擊。
Creepy Crawly Formation|爬行陣形|白方先走 a3、h3 這類小步，讓黑方佔中心。不推薦。
Canard Opening|鴨子開局|白方用 d4 加 f4，控制 e5，像反過來的荷蘭防禦。e4 會變弱。
Bongcloud Attack|雲霄攻擊|白方第二步就把王走到 e2。這是玩笑開局：不能再易位，也擋住自己的子。
Basque Opening|巴斯克開局|白方走 d4 後用 b3 把象放到 b2，支持中心和 e5。因為 d4 的兵擋著，象要等中心打開才有力。
Barnes Defense|巴恩斯防禦|黑方對 e4 走 f6。佔住馬最好的位置，又讓自己的王變弱，白方佔中心就很好。
Australian Defense|澳洲防禦|黑方對 d4 走 Na6。馬在邊線作用小，白方佔中心就很好。
Amsterdam Attack|阿姆斯特丹攻擊|白方用 e3、c4、Nc3、b3 的穩健陣形，把象放到 b2。
Ruy Lopez:Morphy Defense|莫菲防禦|黑方用 a6 先問象要去哪裡，是西班牙開局最常見的走法。
Ruy Lopez:Berlin Defense|柏林防禦|黑方用 Nf6 攻擊 e4，不先趕象。非常結實，有些變化會早早換后進入殘局。
Ruy Lopez:Exchange Variation|兌換變例|白方用象換掉 c6 的馬，讓黑方留下疊兵；黑方得到雙象和開放的線。
Ruy Lopez:Closed|封閉變例|黑方用 Be7 準備易位，不去吃 e4。白方準備 c3、d4，黑方守住 e5，是長時間的調動戰。
Ruy Lopez:Open|開放變例|黑方吃掉 e4 的兵，換取活躍的子；白方很快會把兵吃回來。
Ruy Lopez:Marshall Attack|馬歇爾攻擊|黑方用 d5 送一個兵，換取對白方王翼的猛烈攻勢。
Ruy Lopez:Schliemann Defense|施利曼防禦|黑方用 f5 直接打擊 e4，很鋒利，也會削弱自己的王。
Ruy Lopez:Classical Variation|古典變例|黑方把象放到 c5，活躍，但要小心白方的 c3、d4。
Ruy Lopez:Steinitz Defense|施泰尼茨防禦|黑方用 d6 守住 e5，結實但有點被動。
Ruy Lopez:Noah's Ark Trap|諾亞方舟陷阱|黑方用 a6、b5、c4 的兵把白方 b3 的象關住吃掉。
Sicilian Defense:Dragon Variation|龍式變例|黑方把象放到 g7，沿長斜線攻擊。白方常往后翼易位再推 h 兵，雙方互攻對方的王。
Sicilian Defense:Accelerated Dragon|加速龍式|黑方很早就走 g6，把象放到 g7。如果省下 d6，還能一步走到 d5。白方常用 c4 控制中心。
Sicilian Defense:Hyperaccelerated Dragon|超加速龍式|黑方第二步就走 g6，準備把象放到 g7。
Sicilian Defense:Najdorf Variation|納道爾夫變例|黑方用 a6 不讓白方的子到 b5，準備 e5 或 b5。靈活又鋒利，是最有名的西西里。
Sicilian Defense:Closed|封閉變例|白方用 Nc3 但不急著走 d4，常接 g3、Bg2，之後往王翼進攻。
Sicilian Defense:Smith-Morra Gambit|史密斯莫拉棄兵|白方用 d4、c3 送一個兵，換取快速出子和開放的線。
Sicilian Defense:Smith-Morra Gambit Accepted|史密斯莫拉棄兵接受|黑方收下兵。白方出子快、有 c、d 兩條線；黑方要小心 e5 的推進。
Sicilian Defense:Alapin Variation|阿拉平變例|白方用 c3 準備 d4 建立中心，避開主線的大量理論。黑方通常走 d5 或 Nf6。
Sicilian Defense:Scheveningen Variation|舍維寧根變例|黑方用 d6、e6 的小中心，結實又靈活。
Sicilian Defense:Richter-Rauzer Variation|里希特勞澤變例|白方用 Bg5 施壓，準備后翼易位後在王翼進攻。
Sicilian Defense:Kan Variation|坎變例|黑方用 e6、a6，先不決定馬放哪裡，非常靈活。
Sicilian Defense:Taimanov Variation|泰馬諾夫變例|黑方用 e6、Nc6，出子靈活，后常放到 c7。
Sicilian Defense:Lasker-Pelikan Variation|斯維什尼科夫變例|黑方用 e5 趕走 d4 的馬，留下 d5 的弱格，換取活躍的子。
Sicilian Defense:Nyezhmetdinov-Rossolimo Attack|羅索利莫攻擊|白方用 Bb5 對付 Nc6，常用象換馬，避開主線。
Sicilian Defense:Moscow Variation|莫斯科變例|白方用 Bb5+ 將軍，換掉一對子，避開主線。
Sicilian Defense:Bowdler Attack|鮑德勒攻擊|白方第二步把象放到 c4。黑方用 e6 就能擋住它，再準備 d5。
Sicilian Defense:Wing Gambit|側翼棄兵|白方用 b4 送一個兵，想引開 c5、佔住中心。
Sicilian Defense:Classical Variation|古典變例|黑方正常出兩隻馬，陣形穩，白方常接 Bg5 或 Bc4。
Sicilian Defense:Grand Prix Attack|大獎賽攻擊|白方用 Nc3、f4，再把象放到 c4 或 b5，直接往王翼進攻。
Sicilian Defense:McDonnell Attack|麥克唐納攻擊|白方第二步走 f4，想在王翼進攻。黑方用 d5 反擊很好。
Sicilian Defense:Open|開放變例|白方用 Nf3、d4 打開中心，得到出子優勢；黑方有 c 線反擊。
Italian Game:Two Knights Defense|雙馬防禦|黑方用 Nf6 反擊 e4，不守 f7。白方可以走 Ng5 攻擊 f7，黑方通常用 d5 應付。
Italian Game:Giuoco Piano|安靜變例|雙方把象放到 c4 和 c5。Giuoco Piano 是義大利文「安靜的棋」；白方準備 c3、d4 搶中心。
Italian Game:Giuoco Pianissimo|極安靜變例|白方用 d3 穩穩出子，不急著打開中心，是長時間的調動戰。
Italian Game:Classical Variation|古典變例|白方用 c3 準備 d4 佔中心；黑方要快出子、反擊 e4。
Italian Game:Evans Gambit|伊文思棄兵|白方用 b4 送一個兵，引開 c5 的象，換取 c3、d4 的大中心和快攻。
Italian Game:Evans Gambit Declined|伊文思棄兵拒吃|黑方把象退開，不吃 b4 的兵，局面比較平穩。
Italian Game:Evans Gambit Accepted|伊文思棄兵接受|黑方吃掉 b4 的兵。白方用 c3、d4 搶中心，進攻 f7。
Italian Game:Scotch Gambit|蘇格蘭棄兵|白方先不吃回 d4 的兵，趕快出子，瞄準 f7。
Italian Game:Hungarian Defense|匈牙利防禦|黑方把象放到 e7，不讓白方走 Ng5。結實，但比較被動。
Italian Game:Blackburne-Kostić Gambit|布萊克本陷阱|黑方用 Nd4 引誘白方吃 e5，再用 Qg5 反擊。白方走 c3 或 Nxd4 就沒事。
Italian Game:Paris Defense|巴黎防禦|黑方用 d6 守住 e5，穩健，但比較被動。
Italian Game:Rousseau Gambit|盧梭棄兵|黑方用 f5 反擊，很冒險，因為 g8 到 a2 的斜線會打開。
Italian Game:Jerome Gambit|傑羅姆棄兵|白方用象吃 f7，想逼出黑王。黑方冷靜應付就多一顆子。
Queen's Gambit Declined:Exchange Variation|兌換變例|白方換掉 d5 的兵，局面定型。白方常在后翼推兵，黑方在王翼找機會。
Queen's Gambit Declined:Orthodox Defense|正統防禦|黑方用 Nf6、Be7、易位、Nbd7 穩穩出子，之後用 dxc4 和 c5 或 e5 解放。
Queen's Gambit Declined:Chigorin Defense|齊戈林防禦|黑方用 Nc6 積極出子，不走 e6 或 c6，願意用象換馬。
Queen's Gambit Declined:Albin Countergambit|阿爾賓反棄兵|黑方用 e5 反送一個兵，再推到 d4 卡住白方。白方別急著走 e3，會中拉斯克陷阱（Bb4+）；先走 Nf3 就好。
Queen's Gambit Declined:Semi-Tarrasch Defense|半塔拉什防禦|黑方走 c5，用馬吃回 d5，避免孤兵。
Queen's Gambit Declined:Cambridge Springs Defense|劍橋泉防禦|黑方用 Qa5 牽制 c3 的馬，準備 Bb4 或 Ne4 加壓。等 d5 的兵吃到 c4，后還會攻擊 g5 的象。
Queen's Gambit Declined:Baltic Defense|波羅的海防禦|黑方先把象出到 f5，再走 e6，解決壞象的問題。
Queen's Gambit Declined:Harrwitz Attack|哈維茨攻擊|白方把象放到 f4，盯著 c7，穩健又有壓力。
Queen's Gambit Declined:Marshall Defense|馬歇爾防禦|黑方太早走 Nf6，白方換 d5 之後可以用 e4 搶中心。
French Defense:Advance Variation|推進變例|白方推到 e5 搶空間。黑方用 c5、Nc6、Qb6 攻擊 d4 這個兵鏈的根。
French Defense:Exchange Variation|兌換變例|白方換掉 d5 的兵，局面對稱，黑方的 c8 象也能出來，比較平穩。
French Defense:Winawer Variation|維納維爾變例|黑方用 Bb4 牽制 c3 的馬，施壓 e4。常用象換馬，局面很不平衡。
French Defense:Tarrasch Variation|塔拉什變例|白方用 Nd2 保護 e4，不怕被 Bb4 牽制，比較穩。
French Defense:Classical Variation|古典變例|黑方用 Nf6 攻擊 e4，白方常接 Bg5 或 e5。
French Defense:Knight Variation|出馬變例|白方第二步走 Nf3，先不走 d4。黑方照樣走 d5 就好。
French Defense:Rubinstein Variation|魯賓斯坦變例|黑方用 dxe4 早早換兵，局面結實、簡單。
French Defense:Normal Variation|正常變例|白方用 d4 佔滿中心，黑方接著走 d5。白方要決定推到 e5、換兵，還是保護 e4。
Caro-Kann Defense:Advance Variation|推進變例|白方推到 e5 搶空間。黑方先把象放到 f5，再走 e6、c5 反擊。
Caro-Kann Defense:Exchange Variation|兌換變例|白方換掉 d5 的兵，局面平穩。白方常把象放到 d3，盯著王翼。
Caro-Kann Defense:Panov Attack|帕諾夫攻擊|白方換兵後走 c4 攻擊 d5，常留下孤兵，換取活躍的子。
Caro-Kann Defense:Classical Variation|古典變例|黑方把象放到 f5，趕走 e4 的馬，再走 e6，陣形結實。
Caro-Kann Defense:Karpov Variation|卡爾波夫變例|黑方用 Nd7 準備 Nf6，換掉白方的馬，避免疊兵。
Caro-Kann Defense:Two Knights Attack|雙馬攻擊|白方先出兩隻馬，避開 d4 的主線。
Caro-Kann Defense:Accelerated Panov Attack|加速帕諾夫攻擊|白方第二步就走 c4，提早攻擊 d5。
Scotch Game:Scotch Gambit|蘇格蘭棄兵|白方不急著吃回 d4，把象放到 c4 瞄準 f7，搶出子速度。
Scotch Game:Göring Gambit|戈林棄兵|白方用 c3 送一到兩個兵，換取快速出子。黑方可以用 d5 還兵化解。
Scotch Game:Classical Variation|古典變例|黑方用 Bc5 攻擊 d4 的馬，常接 Qf6 加壓。
Scotch Game:Schmidt Variation|施密特變例|黑方用 Nf6 攻擊 e4，白方常換掉 c6 的馬再推 e5。
Scotch Game:Mieses Variation|米澤斯變例|白方換馬後推 e5 趕走 f6 的馬，黑方用 Qe7 牽制，局面很不平衡。
Scotch Game:Steinitz Variation|施泰尼茨變例|黑方用 Qh4 攻擊 e4，可能贏一個兵，但王會不安全。
King's Indian Defense:Fianchetto Variation|側翼出象變例|白方也把象放到 g2，王很安全，讓黑方比較難進攻。
King's Indian Defense:Orthodox Variation|正統變例|白方正常出子，黑方用 e5 反擊。之後白方攻后翼，黑方攻王翼。
King's Indian Defense:Sämisch Variation|薩米什變例|白方用 f3 牢牢守住 e4，常往后翼易位，再往王翼進攻。
King's Indian Defense:Four Pawns Attack|四兵攻擊|白方四個兵佔滿中心，黑方要用 c5 盡快打擊它。
King's Indian Defense:Averbakh Variation|阿維爾巴赫變例|白方用 Be2、Bg5，讓黑方不容易走 e5。
Petrov's Defense:Classical Attack|古典攻擊|雙方各吃掉一個中心兵後，白方用 d4 佔中心、打開 c1 的象，稍微主動。
Petrov's Defense:Stafford Gambit|史塔福棄兵|黑方用 Nc6 送一個兵設陷阱。白方換馬後走 d3、c3 穩住就會佔優。
Petrov's Defense:Damiano Variation|達米亞諾變例|黑方太早跟著吃 e4，白方走 Qe2 就能佔便宜。
Petrov's Defense:Cochrane Gambit|科克倫棄兵|白方用馬吃掉 f7，棄一匹馬換兩個兵。黑王被拉出來、不能再易位，白方靠攻勢補償。
Philidor Defense:Exchange Variation|兌換變例|黑方換掉 d4 的兵，放棄中心，換取自由出子。
Philidor Defense:Hanham Variation|漢姆變例|黑方用 Nd7 守住 e5，結實但擠。小心白方對 f7 的攻擊。
Scandinavian Defense:Mieses-Kotrč Variation|后吃回變例|黑方用后吃回 d5，被 Nc3 趕走後常退到 a5 或 d6。
Scandinavian Defense:Modern Variation|現代變例|黑方先走 Nf6，準備用馬吃回 d5，不讓后太早出來。
Four Knights Game:Scotch Variation|蘇格蘭變例|白方用 d4 打開中心，局面開放又平衡。
Four Knights Game:Spanish Variation|西班牙變例|白方用 Bb5 加壓 c6 的馬，黑方可以用 Nd4 反擊。
Four Knights Game:Italian Variation|義大利變例|白方把象放到 c4。小心黑方用 Nxe4 再 d5 的假棄子，會把子討回來。
Four Knights Game:Halloween Gambit|萬聖節棄兵|白方用馬換 e5 的兵，靠中心兵一路推進。黑方冷靜應付會佔優。
Vienna Game:Falkbeer Variation|法爾克比爾變例|黑方用 Nf6 出馬，準備 d5。
Vienna Game:Stanley Variation|史丹利變例|白方把象放到 c4。黑方可以用 Nxe4 再 d5 的假棄子反擊。
Queen's Pawn Game:Accelerated London System|加速倫敦系統|白方第二步就把象放到 f4，之後用 e3、c3 的固定陣形。
Queen's Pawn Game:Colle System|科勒系統|白方用 e3、Bd3 的固定陣形，再推 e4 打開中心。
Queen's Pawn Game:Mason Attack|梅森攻擊|白方第二步推 f4 控制 e5，常再走 e3 搭成石牆。代價是 e4 變弱，c1 的象也被關住。
Slav Defense:Exchange Variation|兌換變例|白方換掉 d5 的兵，局面對稱平穩。
Slav Defense:Modern Line|現代變化|雙方先出王翼的馬，再決定黑方要不要吃 c4。
Dutch Defense:Stonewall Variation|石牆變例|黑方用 d5、e6、f5 搭成一道兵牆，控制 e4，但 e5 會變弱。
Dutch Defense:Leningrad Variation|列寧格勒變例|黑方把象放到 g7，配合 f5 爭中心。
Dutch Defense:Staunton Gambit|斯湯頓棄兵|白方用 e4 送一個兵，快速出子，攻擊黑方變弱的王翼。
Benoni Defense:Modern Variation|現代變例|黑方換掉 d5 的兵，用后翼多兵和 g7 的象反擊。
Bishop's Opening:Berlin Defense|柏林防禦|黑方用 Nf6 攻擊 e4，是最自然的回應。
King's Pawn Game:Wayward Queen Attack|早出后攻擊|白方第二步就 Qh5，同時瞄準 e5 和 f7，想接 Bc4 將死 f7。黑方先用 Nc6 守 e5，再用 g6 趕后，出子就會領先。
King's Pawn Game:Leonardis Variation|李奧納迪斯變例|白方用 d3 穩穩保護 e4，比較保守。
King's Pawn Game:Damiano Defense|達米亞諾防禦|黑方用 f6 守 e5，會讓自己的王變弱。白方可以走 Nxe5；黑方如果用 f 兵吃馬，Qh5+ 就是猛攻。
King's Pawn Game:Busch-Gass Gambit|布許加斯棄兵|黑方用 Bc5 不管 e5。白方可以直接吃掉那個兵。
Benoni Defense:Old Benoni|舊別諾尼|黑方第一步就用 c5 打擊 d4。白方推到 d5 就有空間優勢。
Benoni Defense:Benoni-Indian Defense|別諾尼印度|白方推到 d5 搶空間，黑方出馬後常接 e6 或 g6。
Benoni Defense:Benoni Gambit Accepted|別諾尼棄兵接受|白方吃掉 c5。黑方通常很快就能把兵討回來。
Benoni Defense:Czech Benoni Defense|捷克別諾尼|黑方用 e5 把中心鎖死，局面封閉，雙方在側翼慢慢調動。
Benoni Defense:Semi-Benoni|半別諾尼|黑方用 c5、e5、d6 鎖住中心，結實但空間較小。
Bird Opening:From's Gambit|弗羅姆棄兵|黑方用 e5 送一個兵，打開通往白王的斜線。白方要小心 Qh4+ 和 Bd6 的攻擊。
Bird Opening:Dutch Variation|荷蘭變例|黑方用 d5 佔中心，是最自然的回應。
Bishop's Opening:Boi Variation|對稱變例|雙方的象都出到 c4、c5，局面對稱。
Bishop's Opening:Ponziani Gambit|龐齊亞尼棄兵|白方用 d4 打開中心，搶出子速度。
Bishop's Opening:Philidor Counterattack|菲利多爾反擊|黑方用 c6 準備 d5，趕走 c4 的象。
Caro-Kann Defense:Breyer Variation|布雷耶變例|白方用 d3 保守出子，常轉成王翼印度攻擊。
Caro-Kann Defense:Hillbilly Attack|鄉巴佬攻擊|白方把象放到 c4。黑方的 d5 正好趕象，出子很舒服。
Caro-Kann Defense:Maróczy Variation|馬羅齊變例|白方用 f3 支持 e4，不讓黑方輕鬆換兵。
Caro-Kann Defense:Modern Variation|現代變例|白方用 Nd2 保護 e4，不擋住 c 兵。
Caro-Kann Defense:Masi Variation|馬西變例|黑方用 Nf6 攻擊 e4，白方推到 e5 趕馬就有空間優勢。
Caro-Kann Defense:Campomanes Attack|坎波馬內斯攻擊|黑方用 Nf6 攻擊 e4，不先換兵。白方常推 e5。
Caro-Kann Defense:Tartakower Variation|塔塔科維變例|黑方用 Nf6 讓白方換馬，用 e 兵吃回，王很安全。
Center Game:Normal Variation|正常變例|白方用后吃回 d4，黑方用 Nc6 趕后，出子領先。
Center Game:Kieseritzky Variation|基塞里茨基變例|白方先出馬，不急著吃回 d4，常轉成蘇格蘭棄兵。
Center Game:von der Lasa Gambit|馮德拉薩棄兵|白方把象放到 c4，搶出子，不急著吃回 d4。
Danish Gambit Declined:Sörensen Defense|索倫森防禦|黑方用 d5 在中心反擊，是化解丹麥棄兵最穩的方法。
Dutch Defense:Classical Variation|古典變例|黑方用 e6、Nf6、Be7 穩穩出子，再易位。
Dutch Defense:Normal Variation|正常變例|雙方正常出子，白方常接 g3、Bg2。
Dutch Defense:Fianchetto Attack|側翼出象攻擊|白方馬上走 g3、Bg2，沿長斜線盯著黑方變弱的王翼。
Dutch Defense:Fianchetto Variation|側翼出象變例|白方把象放到 g2，是對付荷蘭防禦最常見的擺法。
Dutch Defense:Hopton Attack|霍普頓攻擊|白方早早把象放到 g5，干擾黑方出馬。
Dutch Defense:Raphael Variation|拉斐爾變例|白方用 Nc3 準備 e4，直接打擊 f5。
Dutch Defense:Staunton Gambit Accepted|斯湯頓棄兵接受|黑方吃下 e4 的兵。白方用 Nc3、Bg5 快速出子進攻。
English Opening:Agincourt Defense|阿金庫爾防禦|黑方用 e6 準備 d5，很靈活，常轉成后翼棄兵。
English Opening:Anglo-Dutch Defense|英荷防禦|黑方用 f5 控制 e4，像荷蘭防禦。
English Opening:Anglo-Indian Defense|英印防禦|黑方先走 Nf6，保留轉成各種印度防禦的機會。
English Opening:Anglo-Scandinavian Defense|英斯堪地那維亞防禦|黑方直接用 d5 換兵。白方吃掉後用 Nc3 趕子，出子領先。
English Opening:Caro-Kann Defensive System|卡羅康式防禦|黑方用 c6 準備 d5，陣形結實。
English Opening:Great Snake Variation|大蛇變例|黑方用 g6、Bg7 從側面控制中心。
English Opening:King's English Variation|王翼英國式|黑方用 e5 佔中心，等於顏色對調的西西里，但白方多一步。
English Opening:Symmetrical Variation|對稱變例|黑方也走 c5，局面對稱，雙方慢慢爭奪 d4 和 d5。
English Opening:Anglo-Grünfeld Defense|英格林菲爾德防禦|黑方用 d5 打擊中心，常用馬吃回 d5。
English Opening:Mikenas-Carls Variation|米肯納斯卡爾斯變例|白方很快走 e4，想直接佔滿中心。
English Opening:Neo-Catalan|新加泰隆尼亞|白方用 g3、Bg2 配合 c4，沿長斜線壓住后翼。
English Opening:Four Knights System|四馬系統|雙方四隻馬都先出來，局面平衡。
Englund Gambit:Main Line|主線|黑方用 Qe7 準備 Qb4+，想討回兵並吃 b2。白方用 Nc3 正常出子就佔優；黑后吃了 b2 時別走 Bc3，會中 Bb4 的陷阱。
Englund Gambit:Hartlaub-Charlick Gambit|哈特勞布查里克棄兵|黑方再用 d6 送兵打開線路。白方穩穩出子就好。
Englund Gambit:Soller Gambit|索勒棄兵|黑方用 f6 再送一個兵，想快速出子。
French Defense:Horwitz Attack|霍維茨攻擊|白方把象放到 b2，避開主線。黑方照樣走 d5。
French Defense:King's Indian Attack|王翼印度攻擊|白方用 d3、Nd2、g3、Bg2 的固定陣形，之後推 e5 攻王翼。
French Defense:La Bourdonnais Variation|拉布爾多內變例|白方用 f4 搶王翼空間，黑方用 d5、c5 打擊中心。
French Defense:Chigorin Variation|齊戈林變例|白方用 Qe2 讓黑方不容易走 d5，之後常接 g3、Bg2。
French Defense:Queen's Knight|后翼出馬變例|白方先走 Nc3，黑方照樣走 d5。
French Defense:Steiner Variation|施泰納變例|白方用 c4 控制 d5，黑方可以用 d5 或 c5 反擊。
French Defense:Paulsen Variation|保爾森變例|白方用 Nc3 保護 e4，是最主要的走法。黑方可以選 Bb4 或 Nf6。
French Defense:Two Knights Variation|雙馬變例|白方出兩隻馬，不急著走 d4。
French Defense:Schlechter Variation|施萊希特變例|白方用 Bd3 保護 e4，黑方換兵後可以攻擊這隻象。
French Defense:Franco-Sicilian Defense|法蘭西西里防禦|黑方用 e6 加 c5，常轉成西西里或別諾尼。
French Defense:McCutcheon Variation|麥卡琴變例|黑方用 Bb4 反牽制，回應白方的 Bg5，局面鋒利。
French Defense:Steinitz Variation|施泰尼茨變例|白方推到 e5 趕走 f6 的馬，常接 f4 鞏固兵鏈。
French Defense:Alekhine-Chatard Attack|阿廖欣沙塔爾攻擊|白方用 h4 送一個兵，換取 h 線的攻勢。
Grob Opening:Grob Gambit|格羅布棄兵|白方用 Bg2 讓黑方吃 g4，想用 c4 攻擊 b7 和 d5。
Hungarian Opening:Symmetrical Variation|對稱變例|雙方都準備側翼出象，局面靈活。
Hungarian Opening:Indian Defense|印度防禦|黑方出馬，保留各種擺法。
Hungarian Opening:Slav Formation|斯拉夫陣形|黑方用 c6、d5 擋住 g2 的象。
Indian Defense:Knights Variation|出馬變例|白方先走 Nf3，保留 c4、Bf4、Bg5 等選擇。
Indian Defense:Normal Variation|正常變例|白方用 c4 搶中心空間，黑方接下來決定要走哪一種印度防禦。
Indian Defense:Budapest Gambit|布達佩斯棄兵|黑方用 e5 送一個兵，再用 Ng4 追討回來，出子活躍。
Indian Defense:Budapest Gambit Accepted|布達佩斯棄兵接受|白方吃掉 e5，黑方用 Ng4 攻擊這個兵。白方不用死守，好好出子就行。
Indian Defense:Accelerated London System|加速倫敦系統|白方第二步就把象放到 f4，之後用 e3、c3 的固定陣形。
Indian Defense:London System|倫敦系統|白方用 d4、Bf4、e3、c3 的固定陣形，好學又結實。
Indian Defense:West Indian Defense|西印度防禦|黑方用 g6 準備 Bg7，接下來會轉成王翼印度或格林菲爾德。
Indian Defense:Anti-Nimzo-Indian|反尼姆佐印度|白方走 Nf3 而不是 Nc3，不讓黑方用 Bb4 牽制。
Indian Defense:Tartakower Attack|塔塔科維攻擊|白方先走 g3、Bg2，慢慢控制中心。
Indian Defense:Spielmann-Indian|施皮爾曼印度|黑方用 c5 打擊 d4，白方可以推到 d5。
Indian Defense:Wade-Tartakower Defense|韋德塔塔科維防禦|黑方用 d6 保守出子，之後再決定擺法。
Indian Defense:Seirawan Attack|塞拉萬攻擊|白方早早用 Bg5 牽制 f6 的馬。
Indian Defense:Omega Gambit|歐米加棄兵|白方直接送 e4 的兵，理論上補償不夠。
Italian Game:Deutz Gambit|多伊茨棄兵|白方易位後用 d4 送一個兵，搶出子速度。
King's Gambit Accepted:King's Knight's Gambit|王翼出馬棄兵|白方用 Nf3 防止 Qh4+，是最常見的走法。
King's Gambit Accepted:Bishop's Gambit|出象棄兵|白方把象放到 c4，允許 Qh4+；王走到 f1 後靠出子補償。
King's Gambit Accepted:Fischer Defense|費雪防禦|黑方用 d6，準備 g5 守住 f4，又不讓白方的馬到 e5。
King's Gambit Accepted:Cunningham Defense|坎寧漢防禦|黑方用 Be7 準備 Bh4+ 將軍，讓白方不能易位。
King's Gambit Accepted:Modern Defense|現代防禦|黑方用 d5 還兵，換取順利出子。
King's Gambit Accepted:Schallopp Defense|沙洛普防禦|黑方用 Nf6 出馬，並準備 Nh5 守住 f4。
King's Gambit Accepted:Becker Defense|貝克防禦|黑方用 h6 準備 g5，避開白方 h4 的攻擊。
King's Gambit Accepted:Mason-Keres Gambit|梅森凱列斯棄兵|白方用 Nc3，允許 Qh4+，王走到 e2。非常冒險。
King's Gambit Accepted:Kieseritzky Gambit|基塞里茨基棄兵|白方用 h4 打破 g5 的兵鏈，再把馬跳到 e5。
King's Gambit Accepted:Muzio Gambit|穆齊奧棄兵|白方連馬都送掉，換取 f 線的猛烈攻勢。
King's Gambit Declined:Classical Variation|古典變例|黑方用 Bc5 盯住 g1，讓白方不能馬上王翼易位。
King's Gambit Declined:Falkbeer Countergambit|法爾克比爾反棄兵|黑方用 d5 反擊，不吃 f4，想在中心開戰。
King's Gambit Declined:Falkbeer Countergambit Accepted|法爾克比爾反棄兵接受|白方吃掉 d5，黑方常用 e4 或 c6 換取活躍的子。
King's Gambit Declined:Queen's Knight Defense|后翼出馬防禦|黑方用 Nc6 守住 e5，正常出子。
King's Gambit Declined:Mafia Defense|黑手黨防禦|黑方已經有 c5，再用 e5 攻擊 f4。白方別直接吃 e5，會被 Qh4+ 反擊；走 Nf3 比較好。
King's Gambit Declined:Petrov's Defense|彼得羅夫式防禦|黑方用 Nf6 反擊 e4。
King's Indian Attack:Symmetrical Defense|對稱防禦|雙方都側翼出象，局面靈活。
King's Indian Attack:Sicilian Variation|西西里變例|黑方用 c5、d5 佔中心，白方慢慢準備 e4。
King's Indian Attack:Yugoslav Variation|南斯拉夫變例|黑方用 Bg4 出象，再用 c6、Nbd7 穩住中心。
King's Indian Defense:Normal Variation|正常變例|白方用 e4 佔滿中心，黑方的象已經在 g7，接著走 d6 和易位，再用 e5 或 c5 反擊。
King's Indian Defense:Petrosian Variation|彼得羅相變例|白方用 d5 鎖住中心，再用 Bg5 限制黑方。
King's Indian Defense:Semi-Classical Variation|半古典變例|白方用 e3、Be2 的保守擺法，不急著走 e4，陣形穩。
King's Indian Defense:Makogonov Variation|馬科戈諾夫變例|白方用 h3 不讓黑方走 Bg4 或 Ng4，保留 g4 推進。
King's Knight Opening:Normal Variation|正常變例|黑方用 Nc6 守住 e5，接下來白方決定走義大利、西班牙或蘇格蘭。
King's Knight Opening:Konstantinopolsky|康斯坦丁諾波爾斯基|白方用 g3、Bg2 側翼出象，慢慢來。
King's Pawn Game:Alapin Opening|阿拉平開局|白方用 Ne2 出馬，保留 f4。比較慢，黑方出子很輕鬆。
King's Pawn Game:King's Head Opening|王頭開局|白方用 f3 保護 e4，但佔住馬的位置，又讓自己的王變弱。
King's Pawn Game:MacLeod Attack|麥克勞德攻擊|白方用 c3 準備 d4。黑方用 Nf6 或 d5 反擊就好。
King's Pawn Game:Napoleon Attack|拿破崙攻擊|白方把后走到 f3，配合 Bc4 瞄準 f7。后佔住馬的位置，黑方出子就會領先。
King's Pawn Game:Tayler Opening|泰勒開局|白方把象放到 e2，保守但穩。
King's Pawn Game:Tortoise Opening|烏龜開局|白方把象放到 d3，擋住自己的 d 兵，出子會變慢。
King's Pawn Game:McConnell Defense|麥康奈爾防禦|黑方用 Qf6 守住 e5，但后佔住馬最好的位置。
King's Pawn Game:Gunderam Gambit|貢德拉姆棄兵|黑方用 c6 準備 d5，不管 e5。白方可以直接吃掉。
King's Pawn Game:Maróczy Defense|馬羅齊防禦|黑方用 d6 加 e5 守住中心，像菲利多爾。
King's Pawn Game:Beyer Gambit|拜爾棄兵|黑方用 d5 讓中心同時打開，局面混亂。
Latvian Gambit:Mayet Attack|梅耶攻擊|白方把象放到 c4，瞄準 f7，威脅 Nxe5。
Modern Defense:Standard Line|標準變化|白方用 Nc3 佔滿中心，黑方之後用 d6、c6 或 a6 找反擊。
Modern Defense:Three Pawns Attack|三兵攻擊|白方用 f4 搶更多空間，準備往王翼進攻。
Modern Defense:Bishop Attack|出象攻擊|白方把象放到 c4 瞄準 f7，黑方用 d6、e6 擋住。
Modern Defense:Norwegian Defense|挪威防禦|黑方讓白方推到 e5 趕馬，馬跳到 h5 再回來攻擊中心。
Nimzo-Indian Defense:Normal Variation|正常變例|白方用 e3 穩穩出子，不怕疊兵，之後再推中心。
Nimzo-Indian Defense:Classical Variation|古典變例|白方用 Qc2 避免疊兵，也支持 e4。
Nimzo-Indian Defense:Sämisch Variation|薩米什變例|白方用 a3 直接逼黑方換掉象，得到雙象，但有疊兵。
Nimzo-Indian Defense:Three Knights Variation|三馬變例|白方用 Nf3 正常出子。
Nimzo-Indian Defense:Leningrad Variation|列寧格勒變例|白方用 Bg5 反牽制 f6 的馬。
Nimzo-Indian Defense:Spielmann Variation|施皮爾曼變例|白方用 Qb3 攻擊 b4 的象。
Nimzo-Larsen Attack:Modern Variation|現代變例|黑方用 e5 佔中心，白方用 Bb2 攻擊它。
Nimzo-Larsen Attack:Classical Variation|古典變例|黑方用 d5 佔中心，正常出子。
Nimzo-Larsen Attack:Indian Variation|印度變例|黑方先走 Nf6，保留各種擺法。
Nimzowitsch Defense:Scandinavian Variation|斯堪地那維亞變例|黑方用 d5 打擊中心，用后吃回後出子活躍。
Nimzowitsch Defense:Kennedy Variation|甘迺迪變例|黑方用 e5 打擊 d4。白方吃掉或推到 d5 都不錯。
Nimzowitsch Defense:Declined Variation|出馬變例|白方用 Nf3，不讓黑方輕鬆打擊 d4。
Nimzowitsch Defense:Williams Variation|威廉斯變例|黑方用 d6 準備 Bg4，保守出子。
Nimzowitsch Defense:Mikenas Variation|米肯納斯變例|黑方用 d6 準備 e5，白方有空間優勢。
Old Indian Defense:Normal Variation|正常變例|黑方用 e5 佔中心，象放在 e7，結實但空間小。
Owen Defense:Smith Gambit|史密斯棄兵|白方不守 e4，讓黑方吃掉，換取快速出子。
Petrov's Defense:Modern Attack|現代攻擊|白方用 d4 打開中心，局面活潑。
Petrov's Defense:Three Knights Game|三馬變例|白方用 Nc3 保護 e4，黑方走 Nc6 就變成四馬開局。
Petrov's Defense:Italian Variation|義大利變例|白方把象放到 c4。黑方可以大膽吃 e4。
Petrov's Defense:French Attack|法蘭西攻擊|白方用 d3 趕馬，局面會變成平穩的對稱兵形。
Philidor Defense:Philidor Countergambit|菲利多爾反棄兵|黑方用 f5 打擊中心，很冒險，會削弱自己的王。
Philidor Defense:Lion Variation|獅子變例|黑方用 Nf6、Nbd7、e5 的結實陣形。
Philidor Defense:Nimzowitsch Variation|尼姆佐維奇變例|黑方用 Nf6 攻擊 e4，不急著換兵。
Philidor Defense:Larsen Variation|拉森變例|黑方換兵後走 g6，把象放到 g7 的長斜線。
Pirc Defense:Classical Variation|古典變例|白方用 Nf3、Be2 穩穩出子，保持中心優勢。
Pirc Defense:Austrian Attack|奧地利攻擊|白方用 f4 搶大中心，準備 e5 往王翼進攻，是最鋒利的走法。
Pirc Defense:Byrne Variation|拜恩變例|白方用 Bg5，準備 Qd2 和后翼易位。
Polish Opening:Birmingham Gambit|伯明罕棄兵|黑方用 c5 讓白方吃，換取中心和出子。
Polish Opening:King's Indian Variation|王翼印度變例|黑方用 g6、Bg7 跟白方 b2 的象對抗。
Ponziani Opening:Jaenisch Counterattack|雅尼施反擊|黑方用 Nf6 攻擊 e4，是最簡單有效的回應。
Ponziani Opening:Leonhardt Variation|萊昂哈特變例|黑方用 d5 反擊；白方走 Qa4 時，黑方出 Nf6 還擊，不急著守 e5。
Queen's Gambit Accepted:Normal Variation|正常變例|白方用 Nf3 防止 e5，之後再把 c4 的兵吃回來。
Queen's Gambit Accepted:Old Variation|舊變例|白方用 e3 準備馬上吃回 c4。黑方不要用 b5 硬守，會被 a4 攻破。
Queen's Gambit Accepted:Saduleto Variation|薩杜萊托變例|白方直接用 e4 佔滿中心，黑方用 e5 或 c5 打擊它。
Queen's Gambit Accepted:Central Variation|中心變例|白方用 e4 佔中心，黑方用 e5 或 Nf6 反擊。
Queen's Gambit Declined:Queen's Knight Variation|后翼出馬變例|白方用 Nc3 加壓 d5，是最常見的出子順序。
Queen's Gambit Declined:Austrian Defense|奧地利防禦|黑方用 c5 對稱反擊，中心會很快打開，白方先手比較好。
Queen's Gambit Declined:Three Knights Variation|三馬變例|雙方正常出馬，之後可以轉成許多主線。
Queen's Gambit Declined:Ragozin Defense|拉戈津防禦|黑方用 Bb4 牽制，把后翼棄兵拒吃和尼姆佐印度合在一起。
Queen's Gambit Declined:Tartakower Defense|塔塔科維防禦|黑方用 b6、Bb7 解決壞象的問題，陣形穩。
Queen's Gambit Declined:Lasker Defense|拉斯克防禦|黑方用 Ne4 換掉幾對子，減輕壓力。
Queen's Gambit Declined:Vienna Variation|維也納變例|黑方吃掉 c4 並用 Bb4 牽制，局面鋒利。
Queen's Gambit Declined:Modern Variation|現代變例|白方用 Bg5 牽制 f6 的馬，加壓 d5。
Queen's Indian Defense:Fianchetto Variation|側翼出象變例|白方也把象放到 g2，跟 b7 的象在長斜線上對抗。
Queen's Indian Defense:Petrosian Variation|彼得羅相變例|白方用 a3 防止 Bb4，保留 Nc3 和 e4。
Queen's Indian Defense:Classical Variation|古典變例|白方用 g3、Bg2，雙方爭奪 e4。
Queen's Pawn Game:Chigorin Variation|齊戈林變例|有一方早早把后翼的馬放到 c 兵前面（白方 Nc3 或黑方 Nc6）。出子快，但 c 兵暫時不能推。
Queen's Pawn Game:Levitsky Attack|列維茨基攻擊|白方早早把象放到 g5。黑方可以用 h6 或 f6 趕它，也可以走 c6，準備 Qb6 攻擊 b2。
Queen's Pawn Game:Zukertort Variation|祖克托變例|白方用 Nf3 正常出子，之後決定要不要走 c4。
Queen's Pawn Game:Symmetrical Variation|對稱變例|雙方出子相同，局面平穩。
Queen's Pawn Game:London System|倫敦系統|白方用 Bf4、e3、c3 的固定陣形，象先出到兵鏈外面。
Queen's Pawn Game:Torre Attack|托雷攻擊|白方用 Bg5 盯住 f6 的馬，黑方走 e6 就會被牽制。白方再走 e3、Nbd2、c3，陣形固定好記。
Queen's Pawn Game:Stonewall Attack|石牆攻擊|白方用 d4、e3、f4、c3 搭成兵牆，準備往王翼進攻，但 e4 會變弱。
Queen's Pawn Game:Krause Variation|克勞斯變例|黑方用 c5 主動打擊 d4。
Queen's Pawn Game:Modern Defense|現代防禦|黑方用 g6、Bg7 從側面攻擊中心。
Queen's Pawn Game:Anti-Torre|反托雷|黑方搶先用 Bg4 盯住 f3 的馬，準備拿象換它。
Réti Opening:Advance Variation|推進變例|黑方推到 d4 搶空間，白方用 b4 或 e3 攻擊它。
Réti Opening:Réti Accepted|列蒂接受|黑方吃掉 c4。白方用 Na3 或 e3 很快就能吃回來。
Réti Opening:Anglo-Slav Variation|英斯拉夫變例|黑方用 c6 守住 d5，陣形結實。
Ruy Lopez:Cozio Defense|科齊奧防禦|黑方用 Nge7 保護 c6 的馬，避免疊兵，但會擋住自己的象。
Ruy Lopez:Bird Variation|伯德變例|黑方用 Nd4 反擊 b5 的象，換馬後局面不平衡。
Ruy Lopez:Steinitz Defense Deferred|延遲施泰尼茨防禦|黑方先走 a6 再走 d6，比直接走 d6 更有彈性。
Ruy Lopez:Fianchetto Defense|側翼出象防禦|黑方用 g6、Bg7 加強 e5，陣形結實。
Scandinavian Defense:Main Line|主線|黑方把后放到 a5，白方出子領先，黑方陣形結實。
Scandinavian Defense:Gubinsky-Melts Defense|古賓斯基梅爾茨防禦|黑方把后退到 d6，不容易被追趕。
Scandinavian Defense:Valencian Variation|瓦倫西亞變例|黑方把后退回 d8，安全但比較慢。
Scandinavian Defense:Icelandic-Palme Gambit|冰島棄兵|黑方用 e6 送一個兵，換取快速出子。
Scandinavian Defense:Portuguese Gambit|葡萄牙棄兵|黑方用 Bg4 搶出子，不急著吃回 d5。
Scotch Game:Haxo Gambit|哈克索棄兵|白方把象放到 c4，不急著吃回 d4；黑方也把象放到 c5 守住它。白方接著用 c3 送兵，搶出子速度。
Scotch Game:Lolli Variation|洛利變例|黑方用 Nxd4 換馬，白方的后站到中心，而且不容易被趕走。
Semi-Slav Defense:Meran Variation|梅蘭變例|黑方用 dxc4、b5 換取后翼活動，再用 c5 打開中心。
Semi-Slav Defense:Anti-Moscow Gambit|反莫斯科棄兵|白方退象到 h4，允許黑方吃 c4 並用 b5 守住，局面複雜。
Sicilian Defense:French Variation|法蘭西變例|黑方用 e6，保留坎、泰馬諾夫、舍維寧根等選擇。
Sicilian Defense:Modern Variations|現代變例|黑方用 d6，準備 Nf6；之後可以走納道爾夫或龍式。
Sicilian Defense:Old Sicilian|老式西西里|黑方用 Nc6 出馬，加壓 d4。
Sicilian Defense:Hyperaccelerated Pterodactyl|超加速翼龍|黑方用 g6、Bg7 加上 Qa5 之類的走法，從側面攻擊中心。
Sicilian Defense:Nimzowitsch Variation|尼姆佐維奇變例|黑方用 Nf6 引誘白方推到 e5，再攻擊這個兵。
Sicilian Defense:O'Kelly Variation|歐凱利變例|黑方用 a6。白方這時不要急著走 d4，改走 c3 或 c4 比較好。
Sicilian Defense:Delayed Alapin Variation|延遲阿拉平變例|白方出馬後再走 c3 準備 d4。
Sicilian Defense:Staunton-Cochrane Variation|斯湯頓科克倫變例|白方用 c4 牢牢控制 d5，但 d4 會變弱。
Sicilian Defense:Keres Variation|凱列斯變例|白方用 Ne2，保留走 d4 或轉封閉變例的選擇。
Sicilian Defense:Lasker-Dunne Attack|拉斯克鄧恩攻擊|白方用 g3 側翼出象，常轉成封閉西西里。
Sicilian Defense:Four Knights Variation|四馬變例|雙方四隻馬都出來。白方常用 Nxc6 再推 e5。
Sicilian Defense:Sozin Attack|索津攻擊|白方把象放到 c4 盯著 f7 和 e6，準備往王翼進攻。
Sicilian Defense:Kalashnikov Variation|卡拉什尼科夫變例|黑方用 e5 趕馬，還沒走 Nf6，留下 d5 的弱格換活躍。
Sicilian Defense:Löwenthal Variation|洛文塔爾變例|黑方用 e5 趕馬，再用 a6 應付 Nb5。
Sicilian Defense:Pin Variation|牽制變例|黑方用 Bb4 牽制 c3 的馬，威脅 e4。白方用 e5 反擊。
Sicilian Defense:Smith-Morra Gambit Declined|史密斯莫拉棄兵拒吃|黑方不吃 c3 的兵，常用 Nf6 或 d5 反擊，轉成阿拉平變例。
Sicilian Defense:Morphy Gambit|莫菲棄兵|白方先出馬，不急著吃回 d4。
Sicilian Defense:Chekhover Variation|切霍夫變例|白方用后吃回 d4，被 Nc6 趕時用 Bb5 牽制。
Slav Defense:Three Knights Variation|三馬變例|白方兩隻馬都出來，加壓 d5。
Slav Defense:Quiet Variation|平穩變例|白方用 e3 保護 c4，陣形穩，但 c1 的象會被關住。
Slav Defense:Alapin Variation|阿拉平變例|黑方吃掉 c4，白方用 a4 不讓黑方走 b5。
Slav Defense:Czech Variation|捷克變例|黑方吃掉 c4 後把象放到 f5，解決壞象的問題。
Slav Defense:Schlechter Variation|施萊希特變例|黑方用 g6、Bg7，把斯拉夫和格林菲爾德合在一起。
Tarrasch Defense:Classical Variation|古典變例|白方用 g3、Bg2 盯著 d5 的孤兵，黑方靠活躍的子補償。
Tarrasch Defense:Symmetrical Variation|對稱變例|雙方出子相同，局面平穩。
Three Knights Opening:Steinitz Defense|施泰尼茨防禦|黑方用 g6、Bg7 側翼出象，不走對稱的四馬。
Trompowsky Attack:Classical Defense|古典防禦|黑方用 e6 穩穩出子，不怕被牽制。
Vienna Game:Max Lange Defense|馬克斯朗格防禦|黑方用 Nc6 出馬，白方可以接 Bc4、f4 或 g3。
Vienna Game:Anderssen Defense|安德森防禦|黑方把象放到 c5。小心白方 Qg4 攻擊 g7。
Vienna Game:Vienna Gambit|維也納棄兵|白方用 f4 搶攻。黑方最好用 d5 在中心反擊，不要吃 f4。
Vienna Game:Mieses Variation|米澤斯變例|白方用 g3、Bg2 側翼出象，穩健。
Vienna Game:Paulsen Variation|保爾森變例|白方用 g3 側翼出象，慢慢加壓中心。
Vienna Game:Hamppe-Meitner Variation|漢佩邁特納變例|白方用 Na4 攻擊 c5 的象。
Zukertort Opening:Kingside Fianchetto|王翼側翼出象|黑方用 g6 準備 Bg7，保留各種擺法。
Zukertort Opening:Sicilian Invitation|邀請西西里|黑方用 c5，白方走 e4 就轉成西西里防禦。
Zukertort Opening:Queen's Gambit Invitation|邀請后翼棄兵|黑方用 e6 準備 d5。
Zukertort Opening:Queenside Fianchetto Variation|后翼側翼出象|黑方用 b6 把象放到 b7，控制 e4。
Zukertort Opening:Black Mustang Defense|黑野馬防禦|黑方用 Nc6 出馬，準備 e5 或 d5。
Zukertort Opening:Tennison Gambit|坦尼森棄兵|白方讓黑方吃 e4，再用 Ng5 追討並設陷阱。黑方小心出子就好。
Zukertort Opening:Old Indian Attack|老式印度攻擊|白方用 d3 保守出子，之後常推 e4。
Zukertort Opening:Quiet System|平穩系統|白方用 e3 穩穩出子，之後再決定中心。
Alekhine Defense:Normal Variation|正常變例|白方用 e5 趕馬，馬跳到 d5。白方接著用 d4、c4 搶空間。
Alekhine Defense:Two Pawns Attack|雙兵攻擊|白方用 c4 再趕一次馬，常接 c5 搶空間。
Alekhine Defense:Four Pawns Attack|四兵攻擊|白方用四個兵一路追馬，空間很大，但中心容易被攻擊。
Alekhine Defense:Modern Variation|現代變例|白方用 Nf3 穩穩保護中心，不急著再推兵。
Alekhine Defense:Exchange Variation|兌換變例|白方換掉 d6 的兵，局面平穩，保留一點空間優勢。
Alekhine Defense:Scandinavian Variation|斯堪地那維亞變例|白方用 Nc3 守住 e4，黑方用 d5 打擊中心。
Alekhine Defense:Sämisch Attack|薩米什攻擊|白方用 Nc3 換掉 d5 的馬，快速出子。
Four Knights Game:Double Spanish|雙西班牙|雙方都把象放到對方的 b5、b4，局面對稱。
Four Knights Game:Gunsberg Variation|岡斯伯格變例|白方用 a3 不讓黑方走 Bb4，比較慢。
Four Knights Game:Glek System|格列克系統|白方用 g3、Bg2 側翼出象，穩健又靈活。
Grünfeld Defense:Exchange Variation|兌換變例|白方換掉 d5 再走 e4，搭起 c3、d4、e4 的大中心；黑方用 c5 和 g7 的象攻擊 d4。
Grünfeld Defense:Russian Variation|俄羅斯變例|白方用 Qb3 加壓 d5。黑方常用 dxc4 放棄中心，再一邊趕后一邊出子。
Grünfeld Defense:Three Knights Variation|三馬變例|白方先走 Nf3，之後再決定換兵、走 Qb3 或 Bf4。
Grünfeld Defense:Brinckmann Attack|布林克曼攻擊|白方把象放到 f4 盯著 c7，再用 e3 穩住中心。
Catalan Opening:Closed|封閉變例|黑方用 Be7 準備易位，守住 d5、不急著吃 c4。結實，但空間較小。
Nimzo-Indian Defense:Rubinstein System|魯賓斯坦系統|白方用 e3 穩穩出子，準備 Bd3 和易位，是最常見的下法之一。
Nimzo-Indian Defense:St. Petersburg Variation|聖彼得堡變例|黑方用 b6 準備 Bb7，繼續爭 e4。
Queen's Gambit Accepted:Classical Defense|古典防禦|白方吃回 c4 後，黑方用 c5 打擊 d4，再走 a6、b5 展開后翼。
Benoni Defense:Classical Variation|古典變例|白方用 e4 佔中心，準備 Be2 和易位；黑方常用 Re8 盯住 e4。
Benoni Defense:King's Pawn Line|王兵變化|白方用 e4 佔中心，空間大；黑方接 g6、Bg7，靠后翼多兵反擊。
Benoni Defense:Four Pawns Attack|四兵攻擊|白方再加上 f4，想用 e5 衝破中心；黑方用 Re8 盯住 e4。
Benoni Defense:Fianchetto Variation|側翼出象變例|白方用 g3、Bg2 讓王更安全，慢慢加壓。
Queen's Indian Defense:Kasparov-Petrosian Variation|卡斯帕羅夫-彼得羅相變例|白方先用 a3 防止 Bb4，再走 Nc3 爭奪 d5 和 e4。
Queen's Indian Defense:Spassky System|斯帕斯基系統|白方用 e3、Bd3 穩穩出子，不走 g3。
Bogo-Indian Defense:Retreat Variation|退象變例|白方用 Bd2 擋將軍，黑方把象退到 e7，讓白象留在不太理想的 d2。
Semi-Slav Defense:Stoltz Variation|斯托爾茨變例|白方用 Qc2 支持 e4，避開梅蘭變例。
Semi-Slav Defense:Chigorin Defense|齊戈林防禦|黑方不吃 c4，把象放到 d6，準備 e5 打開中心。
Semi-Slav Defense:Botvinnik Variation|博特溫尼克變例|黑方吃 c4 並用 b5 守住，白方用 e4、e5 猛攻。變化非常複雜，要背譜。
Semi-Slav Defense:Noteboom Variation|諾特布姆變例|黑方吃 c4 再用 b5 守住，常得到后翼的通路兵；白方則有大中心。
Semi-Slav Defense:Marshall Gambit|馬歇爾棄兵|白方用 e4 打開中心，願意送兵換出子速度。黑方常用 Bb4+ 應付。
King's Gambit Accepted:Allgaier|阿爾蓋爾棄兵|白方把馬跳到 g5，被 h6 趕時就用 Nxf7 棄馬進攻。非常冒險。
Blackmar-Diemer Gambit:Lemberger Countergambit|倫貝格反棄兵|黑方不守 e4 的兵，直接用 e5 反擊 d4，讓白方打不成原本的攻勢。
Queen's Pawn Game:Barry Attack|巴里攻擊|白方用 Nc3、Bf4、e3 對付 g6 的陣形，常接 Ne5 和 h4 攻王。
Pirc Defense:150 Attack|150 攻擊|白方用 Be3、Qd2 準備 Bh6 換掉 g7 的象，再推 h 兵攻王。
Trompowsky Attack:Edge Variation|邊線變例|黑方用 Ne4 趕象，白方退到 h4，讓象留在原來的斜線上。
Catalan Opening:Open Defense|開放防禦|黑方用 dxc4 吃兵，爭取時間出子；白方靠 g2 的象施壓，通常能用 Qa4+ 或 Ne5 討回 c4。
Queen's Gambit Declined:Tarrasch Defense|塔拉什防禦|黑方用 c5 打擊中心，願意留下 d5 的孤兵，換取活躍的子。
Zukertort Opening:Dutch Variation|荷蘭變例|黑方用 f5 控制 e4，想在王翼進攻。代價是自己的王比較弱，白方常用 g3、Bg2 或 e4 應付。
`;
const INFO = new Map(T.trim().split("\n").map(l => { const [k, zh, text] = l.split("|"); return [k, { zh, text }]; }));
const family = f => INFO.get(f) || INFO.get(f.replace(/,? (?:with|Accepted|Declined).*$/, "")) || INFO.get(f.split(",")[0]);
/** chess.com 的名稱沒有撇號、連字號和重音，字尾也常不同（Ruy Lopez Opening），所以拿掉這些差別再比 */
const bare = s => s.normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").replace(/[-_]/g, " ").toLowerCase().replace(/\s+/g, " ").trim();
const stem = s => bare(s).replace(/s\b/g, "").replace(/ (?:opening|defense|defence|game|gambit|attack|system)$/, "");
const ALIAS = new Map(Object.entries({
  "queens pawn opening": "Queen's Pawn Game", "queens pawn defense": "Queen's Pawn Game", "kings pawn opening": "King's Pawn Game", "kings pawn defense": "King's Pawn Game", "kings pawn": "King's Pawn Game", "queens gambit": "Queen's Gambit", "kings gambit": "King's Gambit",
  "giuoco piano": "Italian Game", "giuoco piano game": "Italian Game", "giuoco pianissimo": "Italian Game", "evans gambit": "Italian Game", "two knights defense": "Italian Game", "hungarian defense": "Italian Game",
  "spanish game": "Ruy Lopez", "spanish opening": "Ruy Lopez", "berlin defense": "Ruy Lopez", "russian game": "Petrov's Defense", "petroff defense": "Petrov's Defense", "center counter defense": "Scandinavian Defense", "scotch gambit": "Scotch Game", "goring gambit": "Scotch Game",
  "closed sicilian": "Sicilian Defense", "closed sicilian defense": "Sicilian Defense", "old sicilian": "Sicilian Defense", "smith morra gambit": "Sicilian Defense",
  "kings fianchetto opening": "Hungarian Opening", "benko opening": "Hungarian Opening", "nimzowitsch larsen attack": "Nimzo-Larsen Attack", "larsen opening": "Nimzo-Larsen Attack", "sokolsky opening": "Polish Opening", "orangutan opening": "Polish Opening", "dunst opening": "Van Geet Opening", "queens knight opening": "Van Geet Opening",
  "budapest gambit": "Indian Defense", "budapest defense": "Indian Defense", "indian game": "Indian Defense", "old benoni defense": "Benoni Defense", "modern benoni defense": "Benoni Defense", "benoni": "Benoni Defense", "volga gambit": "Benko Gambit", "stonewall attack": "Queen's Pawn Game", "blackmar gambit": "Blackmar-Diemer Gambit", "diemer duhm gambit": "Queen's Pawn Game", "veresov attack": "Richter-Veresov Attack", "jobava london system": "Rapport-Jobava System",
  "queens gambit refused": "Queen's Gambit Declined", "albin countergambit": "Queen's Gambit Declined", "chigorin defense": "Queen's Gambit Declined", "baltic defense": "Queen's Gambit Declined", "symmetrical defense": "Queen's Gambit Declined", "east indian game": "East Indian Defense", "old indian": "Old Indian Defense",
  "damiano defense": "King's Knight Opening", "greco defense": "King's Knight Opening", "busch gass gambit": "King's Knight Opening", "alapin opening": "King's Pawn Game", "napoleon attack": "King's Pawn Game", "wayward queen attack": "King's Pawn Game", "parham attack": "King's Pawn Game", "three knights game": "Three Knights Opening", "four knights opening": "Four Knights Game", "inverted hungarian opening": "King's Pawn Game",
  "durkin opening": "Sodium Attack", "desprez opening": "Kádas Opening", "gedult opening": "Barnes Opening", "corn stalk defense": "Ware Defense",
}));
for (const k of INFO.keys()) if (!k.includes(":")) ALIAS.set(bare(k), ALIAS.get(bare(k)) || k);
const STEM = new Map(); for (const k of [...INFO.keys(), ...ALIAS.keys()]) if (!k.includes(":") && !STEM.has(stem(k))) STEM.set(stem(k), ALIAS.get(k) || k);
/** 完全對得上最好；不行就從後面一個字一個字拿掉再找 */
const canon = f => { for (let w = f.split(/[\s,-]+/); w.length > 1; w = w.slice(0, -1)) { const n = w.join(" "), k = ALIAS.get(bare(n)) || STEM.get(stem(n)); if (k) return k; } return ALIAS.get(bare(f)) || STEM.get(stem(f)) || ""; };
const ZH = new Map(); for (const [k, v] of INFO) if (!k.includes(":") && !ZH.has(v.zh)) ZH.set(v.zh, k);
export const OTHER = "其他開局";
/** 開局的大類：{ zh, en }。畫面上一律用中文，英文只放在點進去之後。給中文也查得回英文 */
export function openFamily(name) {
  if (/[\u4e00-\u9fff]/.test(name)) return { zh: name, en: ZH.get(name) || "" };
  const fam = name.split(":")[0].trim(), k = canon(fam), a = INFO.get(k) || family(fam);
  return a ? { zh: a.zh, en: k || fam } : { zh: OTHER, en: "" };
}
/** 英文全名 → { zh, en, notes: [[名稱, 說明]…] } */
export function opening(name) {
  const [fam, rest = ""] = name.split(/: (.*)/), a = family(fam) || INFO.get(canon(fam)), parts = rest ? rest.split(", ") : [];
  const known = parts.map(p => INFO.get(`${fam}:${p}`)).filter(Boolean).pop();
  return { en: name, zh: (a?.zh || OTHER) + (known ? `的${known.zh}` : ""), notes: [a && [a.zh, a.text], known && [known.zh, known.text]].filter(Boolean) };
}
