# 0031 review r1 screen parity

Compared with the reviewed head `2deeaa3` on Chromium 156.0.8078.4. A case appears when positions or line assignments change. Numbers identify bars and § marks a section header. The 1280 px fixtures and all print data are unchanged.

| Fixture | Before | After |
|---|---|---|
| sample/320 | § / 1 / 2 / 3,4 / 5,6 / 7,8 / § / 9,10 / 11,12 / 13,14 / 15,16 | § / 1 / 2,3 / 4,5 / 6,7 / 8 / § / 9,10 / 11,12 / 13,14 / 15,16 |
| empty/320 | § / 1,2 / 3,4 | § / 1,2,3,4 |
| dense-chords/320 | § / 1 / 2,3 / 4 | § / 1 / 2,3 / 4 |
| dense-chords/390 | § / 1 / 2,3,4 | § / 1 / 2,3,4 |
| dense-both/320 | § / 1 / 2,3 / 4 | § / 1 / 2,3 / 4 |
| dense-both/390 | § / 1 / 2,3,4 | § / 1 / 2,3,4 |
| dense-nashville/320 | § / 1 / 2,3 / 4 | § / 1 / 2,3 / 4 |
| dense-nashville/390 | § / 1 / 2,3,4 | § / 1 / 2,3,4 |
| fine-romance/430 | § / 1,2 / 3,4,5 / 6,7,8 / § / 9,10,11 / 12,13,14 / 15,16 / § / 17,18,19 / 20,21,22 / 23,24 / § / 25,26,27 / 28,29,30 / 31,32 | § / 1,2,3 / 4,5,6 / 7,8 / § / 9,10,11,12 / 13,14,15,16 / § / 17,18,19,20 / 21,22,23,24 / § / 25,26,27 / 28,29,30 / 31,32 |
