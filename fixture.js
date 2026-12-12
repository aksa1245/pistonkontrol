// Alıştırma aparatı için çok ölçekli eşleştirme ve kol açısı ölçümü.
// Puanlar görsel benzerliği gösterir. Sıkma kuvvetini veya oturma derinliğini ölçmez.
(() => {
  'use strict';
  // Sınıf ve ortalaması çıkarılmış, yüksek geçiren süzgeçten geçirilmiş
  // korelasyon katsayıları (22 × 22, işaretli 8 bit).
  const features = [
    [0, "NPS7nIap4zQIv5/HNnVzOOss3dbZ2VxMEsyxyidMQjH+QmRK/rHAPfrR1NZkZF4u28fnGCZAQ0oiyZyhsO8kzM/PXl5pZEoO4N3q5eAiGruf6vQSTMzHx0JFTV56f0/vu7i6x/UpO0c9LEod688IAfkNUn1/Ns/l+gb8+erW0cr6QwgG6ruamcIiclL8EC8zMxMB/uvU6z7W7w7WurWjvT1oQz5XYFExJlQn1t029dtHNufWv7rUOVny6AQnQ25hJ//oKjPZfF7q4ODdu8Xvv6mpwtMnWSIJGv4I02Qh3d3/48AN3raxrrapqegvMS/v9f671OXgCC/r69HYu7axo66c7U0G6+oircTo6Pcs58DP3bu4yrgSlb8k597jH8ng5+jt7crAxc7AyePrJ6it+dTR2APi9+XU4Ovdv8LY6yw4Q00z+eXH1szi7fLe08rJ1tboJ1JSTU9NUSnHsLjE1ur05dTTsKvoQmFRQz1AQ0Uv98W2vdHnA/nU6MCkHFlMNiwsKjM2Oz4q67rH5/rbyef+9ykuIRwfISQqLzQ7SDjZuvX36PodHRgOExgcEwsXISwvND5A4qkTEgYcHRcOAff/ExUSGBomLjQ7O+KjDh0fFxUQCPrv6wkVCxIaJC82PkUBqw=="],
    [0, "KzM3OTk8QUE8OUNDPfqptuPsDga7tBIlLjAvLi8oEgoYKUBEIRIcDgAi9uEBESErLikbB/zl7+wmQEEO2M7NCgb28BEfJiwoGgfRr87A1xI1OgbUzwMDz9zsCx4mKyUbzcTO2bu04RgzCtX2IeXOztnsDigwOS8OEhT8+f38/BH+9zYH3Ne9rbfrIkZQNTU2HBwmMADY+QoV8PDUvb22p98wSkkk7AMmWjb54crzFRLh1c3PxcWt1RUhGrGpygczB+Lh2xEe29vj3M/NqpzA3PqtqbClzf3y89/+HtTZ6+PUvZ6Wnp6tmJmcmaLN+e3o9hv97fIGDRAUEBAeIhDt4+KZrPzr4eL+EQ4UHyUoKCwpMjo5NTIm7bvo1dXP4gAACBIiIh8eHiIvMDIvLy8L+cDAwc/++v0EERoXFRcXHyYmKCkpKS4LwLfH+vr59/4OERAUEhcfHyEfISgyQBzUwfn5+fb2ABQIDRIVFBUbHyIoLEBKKNH+/fn39PQVEAcLGBgOERgaJR41Sk3r+ff6+fPtBw4HEBUXFBUaGyUOITMh1fn3/vb28PoOEhsYERAVGBwoIh7+0cf59/n29Oz2FCEhGxANFBgaHg3Kr8HH9/f28/Lr/RslIRwRBw0aG++egZizwA=="],
    [0, "GxMGAwkOEQ4GCAn5Fj390fUBESPYth4dEQkLEBYYCPvz7u77Mjs4NyIlFuguKBsRExYTA/757ujp6fEA8ebhBi0JMy4lHhoN8+bm6Ojj4+bo6+ze2fMe2PYQJSUG8+buFSsuJQ4D+fbp8ezjMPb+GBD24ez7BjJFT0clHS46/eb28SYwKhrz3OPk9hpNXFxVSEpcXy716AsYDhX+7uPp9QYL7NbRzNQIf3koGvAAGBH4COzz7gHxzMnP276vr9Q4SB0e7hEeAQ7u/f0F2c7W4OTHt7Ky1i1PLQMFIhEd9QUJ/dHb3OPk1s7Wv7v+ZCYTACgaIPEADfbP3On7CxH95hDG4U0d/ukgFiD28wsA3OjxBRobExgG4eg4COzcBhYj9egDDezp+xMrFQsRGvX2I/Dg3vsVI+7R+BAR9QMVKAkBGB3+BgHk3ub7CyDzzuETNTAQCwkGBR4a+fYB69zsAAke+dnb8Bo7GgMABQAB+/b2+fXh9QMTHf7h4+Pj/v0GCRENGg34/QMl6P0IFRoA6+HmzsfEyfAGAQ356+z7/fAFCQ4NA/Xw5NHLzNP4BgEL+ezh2dP7DQsIAQYF/fjk29vc9Q379eDZ1tTb+wkO/vgRVBsTBvXm5Owi6M7M1tvc5PMAEA=="],
    [0, "Be7r/TNMYVRqYwq2urvUN9HKz9vk6QX99vb1By03FPrPu+Hm6SD/ytHZ4+kJCQUFBP34+ujm7fIuKR4WOg/f197jDgoKDg8A9e7m4+Tw+/bc2y0hG/bZ2xkUEQ7/7vDw5OPk4+bz7t8HK+EH7dQlIRv96NnmABIcHA4HBxYJBzru6fjXLi0R6PPyAhk1R0QyIylhUQoMJQT4+CkS8tnk7f8wUVNYTE5mfVgp9gI6IAkP9uTp6PoUCvDZyM3mMn9qKyX4EjIh+vbp7vAE7cjHzbisrMLyP1Q3LekWGe3u8vP68MjI0tK2rKapvdw/XCn7/xfc4/D7Bd/P0tHS2+Ho/cSx8lsPAuQJ197z/wfkytTc8AwK/x742+M9CfjS69LP7fUE9tHb7hYrJSYuEfMCN//p1twCzc/p8xHy2QIpMB4eMyn2BCD23NnjWSHZxe0UMA8SJi4jKVMzDP37AOvf8F5FG8DN9ThJIxYbGyY3Ef/19vXt5vhcUzzktcXo+g4OAAAA+v8F8vP1FvL9Qk9RI83I4crAyNb9/QQE29nh4/b1+iY3T0kZ4fPUxMTK9e7y+tzf3Onr9foWHj9PMiD2zM3S6AL19vjf4eTt8/0PERItTklZGfDj3+kOMv3e1+Hj7gQWHg=="],
    [1, "5woMCADu278CLy31+fjl5+jt8PT09QAVHBkXGBwaHhLmx/UZ6uPm6e7x8vQXHiImIiIpLh7etr7LBP/d4Obt8PHxHR4mKigmLjAg9sC3xtcX3tnf5+vv8B0cIiUhICkyKBn/09vY9gnh3d/m6+4cGRoZFxciMC8iGurb3/YWAPLf3uPmHxwWDgYOBjA2MR4YJCYpJgf28d3d4SYhFgjnx7rnLj0sFjBJbGgyAOvy6uAoJx8R9M7LwQQ3MQwGLVVmXzL45v//BCYnIRwF3rjJHy7/rs0sTlhUF+jpAMLfFjAyLQ3HxhEvCp6BwS9EVDHp4vi9vsEIPUU+Ddv+LBWthI8PMEYv4ObuycnLwA9LVkQODS4cxqjQLTJFFt3g29DQ2tXQFVVoLhY8OSIZLDRAOvnh2djY2OHv8OYeVkZQWUxHSUtJOhLo4+Da3t3n49j29QI6VVFOTUw+KQ7n4eji497d4+PW2+sBDgoEBQQC/PXq4vH09/Db2+Xo3t/X6AHv2Ojw5ubl2N/w7/z44uPt8N/j6PT/4cnR39bh4tjd4OP1+fn09/7t1usEEPjl5e3m7eri4N3p+PwSCAoODfj8+e/x6fD1+Orl4OPn7v0HGhYYGCUgGfzZ2dvn/iLw3+Hn7vgFDQ=="],
    [1, "FR4gHh0bFxsTCg/Jn6a+4/rezdLX2hceIiUmJicrHggPIQv97ukCE/3z39gbHSMpLC4vNCcLDjApKfrF1Rf49/bbFRQcIiYrMDQrHRIrNSkr6M74Bdb27xAOEBIVGBkdIyEgHiswLCH48Rn23PoLCwoJCAYABhcdKzEiJTw6E+gGEvv4DwsGAe7R1uDa/CczLh0mSjr/1wodExMQDQvlzNvT0NcBIzc6KSpCMO7hDxcOFBQYFPrs6uDYwsX3OEgsKzo1+Pob3/QJHCMYCvTMtKikqNMeRz0/Gd7lC7rA3BImKxnlubGnopaRqRUiNBTQ2+jCw773PkUu7q2pqKKUhqs4Iz4Z4NvR0NHM1kxfLAXavrKkn7QQSEJP8tjW1tzY4NYzbjcGOT0mHBsrRUhWMeTh1d7m2PLl+iMrS39yU0tZX15ePgHe5tve6tbg8vHmEFVscGhncGtYK/vk6O3k4/bj4Nzs8wklJiUnMDUnD/Ll5fL7+OkC7+nc2N/6Ewb37+7x7/Py4Nzl6OrtC/vx7t7b6N7KzMrY6u3m8d7e3t/l8Qjz7vfv6AL7zL66xObx7ffj3N7k7fYN/PP9Avr8CdbNztv4/PLs29vh5PMCFA4SExUXDvfQzNPe9hz63NjY5vcBCg=="],
    [1, "+/Do7DA1OyosRSrPxcrXBvzR0tzj5QH59PL8DiMmDRTqwNz8DBga+uXe4OUCAf/7+vX5++jj4d8IEwD0GhgNAebgAgIEBAH47uXc19fe6+7h0PAh7Pr53wkGBAX+7Ofg2NnY2t3q7OrkGfvh9/EPDAj/5Nfe6wAPFRUSHwzo5wAP9+v/FhQI7e7a9CNDUVVWY2lLDuTeCRQLBSgU9NHX+TNFT1dcY2pyclYT698cICYL8tjP8Co2My4hCQkpSWNmSAzfAico9eDT0x00NQzdvKWesPFEVl4V7usjKuvk3dw2NTPQpZ2UioGOEz5PGOreASbf5t7hPDo4tqCltrXT2BItPhDd2NwA4eve2SQkKfn5EjM9QzgwMzv619Tf8Nr3ARU2Q0pRUUtHNiowN0Qj6NzZ5O7mQUxHOy0kIywvLDtER04q9N/r3urz2u3+8+zyCTdOUU9RUUAg8t/r7e3u9NfmDPvP4QANBwsJDg3+9Ofn8QH57vPZ5RkYzdTk5Ofk5ufw8/Xl5Ofq5vD06AciIuDd4czDw8Pg7vD55+Xf3eTy+/4gKibu4/zazMvM6vj1+erg3d/s+gkLJC0f9e342tPU1+3/9+XZ2uHm9wUQGiInGPsAC/Df2t7jAf7Z19/r/ggLDg=="],
    [2, "DQwIBxs4OjMnMySknLzR9CLtvLe7vgUNBQc1TR8g7e0D4eEgLhQPOP7y08IbJSQ4bn83KxERFC41JPTVzyUH9frVAwD6BxEbIhjaq6Ot2hgR6djrPs7h9+Tr8OnK2xn3BdOci4XhLPL0+S4M2/ATDwfpu+YkvgVPFKOE6DMk5OEMEffpIh35vK27IuuY0Tc86CIDWxbV5CArIgPwwqSy4vcpFgUDPzoN0TVKAdH5MDfavq+36TXtyu7++u3KByQbQSTk2CI/wLS+xzBD/sO+qp6to8AYLhsp39EFPrCwvsVKSg3Ayqqrr56cxfL1HdPT2xarsLu3PD4k4t/WwNPt/BgWCjzRz8nWwsfM2iUuMCAYGBsyPjo1KTInx8LO2wgRGCcwMDdBPicfKz4/Pjg19MzH0+IUICkyNTAzREgzGR0yPjIw+sPK0drpDBgnMzUrLi44MhQKCAUbINXF5PDi9AoYKTIuLCsuKSQWCBErPz7uzuIM6foKGCcwLCkpKyklGQwZMEQy1sLO5O76AREdKyspKyUkKykRFCwu2LnAzOL0+fkIESIrKSkgHSkzGxEi3bC5x9Hh9Pr3AwoUIiQkGxskMAgRLN2ou87d6fL56/QABxQdGxYYGxkAFhu5rcDT5Ovr8A=="],
    [2, "SUM4JTFLUl5yaT3EpbPB2hLlvL/Eyy4mGhIuRU5MOwz0x8sJHREWJfHn0MoPCwL0ABEa/O3c6iIgF//u5C8C+vbT+vfiy7/CxMvQyrvR+iMG4sjrKdTl693i8dfn5P3338KZkJblJevq5ybrzevx/DEcAgsi1vwv6JOByiXn1OAFBuDNIx0vNBTuINyS5UEArfb8A/TZ2gYC9zElDiLuvugi8NDnNB8M/TU7N+jwEQ/z06ibtv3g0RQ3DiImIiwyMTEoJisUyrarsPkd8cUPQwgiLCYjHxwgLC8uF8jExMU4LAXUEi8jICAfICAXESMiF//Ky9bRTj4pFCUgHRwZFBcaGQ4M9/q11tTW0ztJLyUfGhoZFBISFhYWBvHtmd/a2tMUSyAaGRYUEhIRFBESGhYPC+Xq4OrW5RYUEQsOERERDg4REhYZFBkU8OLa4v0PDAkGCAsOCAgLEhIWGhoWF+jx8OsLDAkMDgkLDA4LCQ4SFB0dCNwGCwYA/wMJBgkJCQkMCwgODxIfH+ef/QIA+vbu8fkCAgYODw4LCQkRHCMCqPn59/bz7ujo/QICERIREQ8ODxYmBav29/Dx8+vn5Or/AhcaFhQUEg8UCdCi9Pfx7vHt5+Da8QUXHBkWFBIAyq2bng=="],
    [2, "ygUXJSgoJSwiHyUkFAXor+TNr7C7wt8UKjIvIBIaIigwLRQECPrlEOjo0sPqGi00NCwdFyAtLTIqGhUP4v3n5/LQ2BUtMjA1LyQVIigvMDQ1IADXDL/a8rMcMC0lJCAiHR8oLx8sRUQ6/wzy0OqrFDUqEgoHChIdMj89NDQ4TVIVBO/gqPc0NTIU5eDwFThSXFxRNS1POA8gGqqz+CxSWiDi3e0CSWdtbWlAFdzYHSy1o6LYOl1cKuzix80lXWdpRO+XtQowuLComhU3SU8kxZiPwx81KAwAn63sIMK/tagU+hgyQhy3mJrHOBXiDbO31PjNysO4JPoQBzBi58O6uOpHJxDAwMfa2trXwjA1MggFKN+jve33Gkky4sfK2uXf6s8MVVk/HxDq7wolMDw1LAXg0uD45+3c3SJidX9dLzVVaW099ejv19jkCPDg1+LnHVl9f3JtdWEs78/Q5erc7ATv4sfN5RQqHxocHBL94tXQ3OcI4O/q4uXVw83n8O3w8vDy7e/a0NXX4ujv19fl6tXQ59CypajA0tTt39XSy9/w8u3i6vLs3ATsv7Cwy+Xf7+LVzdfk8vQEAgQC//X/38K9w9Ty7d3Q0tjd7P8CAgoaHBAKEPDPyMfSCBrd1eTwBxQSDA=="],
    [2, "x9kBGRcSDhIXHCgLr5eVuuPGqKixuNn7FCAcFRIOFBwxGwgCBOjSBOPjy7jo9ggZHBwVGRscKiMXCQ0UASflzuPG8+76CxUjJSgsKDZBOiAnQUhPQdu93vHh7wEVLC8xLyovOkQlIEhPSTXxu8vs4PoJFyw4PTMsLCIeEhkvOCX/7+HZ4+P/DhsxSFBCNS4I8dfjC1BbZ3p/cdvzCA0iPVJXSTsn+rq9tLb76O76Fx7v/QsUJ0JVVEg4FNzJ4OH4DdWlr/oiBggQHjVLWVlQKO/6KEg7GSAVrLPUF/gUIy5BUF5gVzYEGT1EOwIUM7vBvfug0hQ1QkhQT0szBAkVFQH2Kjq7zcbVsa7O+hkqJRkgG//z9vT4IDocwsfJ1c2/xrHBCwLx8SwxHCInMTo69OrZztnoy9DBnsQBBv0OIzhETU1GAtnq1NLe/+HVuq6oxP0vTVxjYlI289nl6vPb7An03sG2wfMICRcXFA705+HQ19773PEN/eDJvbrZCSr/29Xq5+fUwsvL2eDsAf3lx7u71+Xnu6+73Nfl3M3Hxtfl7Aj96s7Buuz/7tzO1erg5dfLydLX7wsIAvbh0M7u5dnh4N7/+NvExs7h+A4b+wIJAvPn+gTq3NLbFSrj2QIiJyceEg=="],
    [2, "3tHAvwAPFyQtLykhKkYgIBfLtr7Cy+nez+YXKi8yNTIzJggXIRgdFO3y3s7s5uAJLT88JyYqOTsIAA4dIAvk5Pvg8unwHj5COCMkHjZAKgsCGi3/G9Xg+/bk5iBAPCwnLyMsOUMjAgUnFeTy4/X15NISWjsDES0sFQVAOxoDCBe52/L48OTA3WZU/PMvNiDn/lE4LwvSrMz5FeHMqqldbxfzJkVC+dJJVVc+zKy+1f/buambL3hh2wJOXSzeBl1vVAK7y9Lg0cC4nv5MY//GOWNL+M8bXjkjz9va29TJwq0CAlFAyQ9bVQzs4O8IMNjh293h2M+4Ggs1RtT1APLv9vvpDC3O2Njg7OHYww81NSz4/8zj4O32EiYYydHa5PXg6dLpQExGLQnIMDMsLDM19uPa2+b+4eTk2AJPc2EU81tXT0U/Bdjk3dvqBefazubnBlVXCw5/VUgt9drm8Pjh8AXs18nY5w8qEv/8DPnz9ura4OT+5vMF7dLM18vaAxv/6c/m6fLdzNTY3ufw7dfMz9rY3e/8yLvG4d3w4NLU0t7t8vPVz9La2P4SD+fS3e3j7N7R0tjd9QwI/vLp4ekUAvLm3eQC/ODR0d3m/xIbAxEzI+/pAgby4dvjFyTm1eQSJicbFQ=="],
    [2, "1MzO5uTQ6P7i2u/TwvUHBREc69vT0uve9yYgFCIH2uYWMBQUA/HtJAUF9doJ/REdHiEoGe//ERkkGv3i1PoZ3vLzC/4NFhUZHRnapefzzvse+/bxIu/f/gr5CiYlHRwY443x4Ji7CgLt9gsK8ucC+xgwODApKRbiDdiBrAoSAePxFBUH+QIuQD05NTU4MSjYo+sGDxn23v4kJfMePUtFOjg4PT0wJiUR1v00BfreGSz5NkhPQzUwLTIyLjk8KgX9Libx5AMtCz1BOi4kHhwYHik8QDQsITA23+jjFBUP/voPCgfm3Nv1HDQ2MjJLU+Pn0OgR8rCh5PsC9uPf1sPqGi45U1jc19DY6t/IuNQWBiUN69PoFBkiLT8d4NTU3/rq5NPH+ywuKf7iHUFAPUMu7+Lf2OMD8ejk1Mv3QEQU+TpYVFEo7dPq5t7uCvno2+Le0t8VGgEyPCT94Nvq7gXn9wv96Nzg3+P6ChEH7erm6+fX3+T17voJAu7Y4OPf+g3r39bn5vHn2Nza6PL2BgLu2tLa8gcP5NTc7ujz7t/c3ufz8woB7t/X3woOEf/u7ffy7+Pa3OLr9vcDBf7v4+IHBfXr4+cNEerW3uLz/gID/QIJGe7q8f357uruFSLy6OTxGhwaGA=="],
    [2, "3gIUGyc2Oi4hGxcHAw4kHRfSo6y5wfoMFBsmNzovKh8bGxQKHy4zLPfWxMD4EBgZHywvKyoqKzUzKh8dIzUd3uHE7xgfHBQYHyEnMjxIRUxINywmCb3W1+QXIRwH5fj//hQMESRLVklCOSDiv+Ha/yEfAabHuJjXtIib3iE5REdAHeDR2fcrKwKh1e+NqffTga374gw8TUcm/8jkJjUJyOAYCd7RLxgM2cbx6x9FRTa2xyE5GfPe6RwsIRkREuLSAtPI+ixCrcMzSyD66+Hx9Ojd1xtRFRAOuMjgBq7HSWMkBgLx+PTe2dLdMRkUK8jPxNW7vxkqIxgc+//86N7V1+kJHzLa4MrOysrdzxk5NyEXLA74+vsCITUg3NfR2dfL6eX/TEVIUVw9JywoMUBB++va2eDm0eDv6xlUZXFbTE1TWFtXGOLr3Nro9NrV1ezrEFt0dXt7d2VEBeLo7+3e8Pvo2cvX5QwdFxwjIxgB8ebe4ukG4vH/793P1cvkCRX65uDs6OzZz9XZ5uXw+/Tl2tbW5u/tv7XB2dnr2tPS1uDs7f767Nza1goS/9XK2eji693W19zg8QYGAvvs5eYR/Pbm3OX7897S09zk+g4b+wIGA/j3EAPt4NbeEhXg3f8XISggGw=="],
    [2, "1cG4vvX/9/cFFQqkgaK7yvPCws3V3Njf7gojHRUUGBj42/U2TAoG9+XU1NrpCyorJiQkHR0gHTxTUUQA5yD+BenX3vQXLjIxKiAkLjQ6SEAq48YX6eX839Th+BsuMiskKi0rKBLx9e3+BSDh3/fV5/UOJC8vKy8rHQW2rPwrXjYd/9z32u3zBx8mLTIyKhIJ+/AOIhX5CRcNANvu8wokHCg1MR/bn7D16vTbxtAcKyjj8/gZKiMnMSr/qLTs9cb1CdfD9C8y8fcKKjQuJyod8brB08a/7Rj0zeEiNAADLz09NSggFQsKGB0S6vQSDdDl/yICIExIQTQqGw0SIjo5NCArIiTf6tf44hA4REAyJxwVER8rKiMcOjon497U39ra19sOJBsiEQDx9Q0bHzZBC9zU1dzm2s+wxhQfGyoqHycxNjpBJO332trj9N7b0LjICy06PTpLU1JEHefc4t/f7v/t4dTRwcL0KkBARDomB+Ha5ub+5/UK9+bX29Pn8OLe5e3t6fDi1N7h9/D3C/zt29rR3AIL4+7t6eXt2tTY2uPx8wn77tzU2ukA/83I3Oni8+Hb2N7l8wAOAPPc1dUGCw7t3+3w5+za19ze8AccCwn+59XYAurq4+LsFPja1NvsAhsiIg=="]
  ];
  const scanPairs = [[65,31], [46,92], [77,38]];
  const score = (s, cutoff) => Math.max(0, Math.min(1, .65 + (s - cutoff) * 2.6));

  // Uç kısmı görünen kolun iki kenarında metal / çevre kontrastı.
  // Görüntüde y aşağı yönlü olduğundan pozitif açı saat yönündedir.
  const rays = Array.from({length:96}, (_, i) => {
    const theta = (2*i-30) * Math.PI / 180;
    return [Math.cos(theta), Math.sin(theta)];
  });
  function sample(data, stride, x, y, dst, start) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x-ix, fy = y-iy;
    const p = stride*iy + 4*ix;
    for (let k=0;k<3;k++) {
      const j=p+k;
      dst[start+k] = Math.round((data[j]*(1-fx)+data[j+4]*fx)*(1-fy) +
                                 (data[j+stride]*(1-fx)+data[j+stride+4]*fx)*fy);
    }
  }
  function contrast(a, k) {
    const dr=a[0]-a[k], dg=a[1]-a[k+1], db=a[2]-a[k+2];
    return Math.sqrt(dr*dr+dg*dg+db*db);
  }
  function pose(src,x,y,side) {
    const w=src.cols, h=src.rows, data=src.data, stride=src.step[0];
    let best=0, heading=0;
    const rgb = new Uint8Array(9);
    for (let i=0;i<rays.length;i++) {
      const [ux,uy]=rays[i];
      const dx=.065*side*uy, dy=.065*side*ux;
      let sum=0;
      for(let k=0;k<40;k++) {
        const radius=side*(.236+.294*k/39);
        const u=x+radius*ux, v=y-.19*side+.76*radius*uy;
        if (u<Math.abs(dx) || v<Math.abs(dy) ||
            u+Math.abs(dx)>=w-1 || v+Math.abs(dy)>=h-1) continue;
        sample(data,stride,u,v,rgb,0);
        if (Math.max(rgb[0],rgb[1],rgb[2])-Math.min(rgb[0],rgb[1],rgb[2])>=36) continue;
        sample(data,stride,u-dx,v+dy,rgb,3);
        sample(data,stride,u+dx,v-dy,rgb,6);
        sum += contrast(rgb,3) + contrast(rgb,6);
      }
      if (sum>best) { best=sum; heading=2*i-30; }
    }
    return [heading,best/40];
  }

  globalThis.Fixture = class Fixture {
    constructor(cv) {
      this.cv=cv;
      this.mats=[];
      const alloc = (...args) => {
        const m=new cv.Mat(...args);
        this.mats.push(m);
        return m;
      };
      try {
        this.gray=alloc();
        this.small=alloc();
        this.blur=alloc();
        this.filtered=alloc();
        this.out=alloc();
        this.refs=features.map(([label,encoded])=>{
          const r=alloc(22,22,cv.CV_8UC1);
          const raw=atob(encoded), data=r.data;
          for (let j=0;j<raw.length;j++) data[j]=raw.charCodeAt(j)^128;
          return [label,r];
        });
        this.scanIndex=0;
        this.reset();
      } catch(err) { this.destroy(); throw err; }
    }
    destroy() {
      for (const m of this.mats) m.delete();
      this.mats.length=0;
    }
    reset() {
      this.track=null;
      this.prev=null;
      this.motion=[];
      this.until=[-1,-1];
      this.last=null;
      this.lockedScale=0;
      this.lockedUntil=-1;
    }
    match(src,t) {
      const cv=this.cv, short=Math.min(src.cols,src.rows);
      const best=[[0,0,0,0],[0,0,0,0],[0,0,0,0]];
      cv.cvtColor(src,this.gray,cv.COLOR_RGBA2GRAY);
      // Her karede ana ölçeği ve son güçlü eşleşmeyi izle. Diğer çapları
      // dönüşümlü tarayarak işlemci yükünü ve telefonun ısınmasını azalt.
      const scales=[55,...scanPairs[this.scanIndex++%scanPairs.length]];
      if (t<this.lockedUntil && !scales.includes(this.lockedScale)) scales.push(this.lockedScale);
      for (const size of scales) {
        const k=size/short;
        cv.resize(this.gray,this.small,{width:0,height:0},k,k,cv.INTER_AREA);
        cv.GaussianBlur(this.small,this.blur,{width:11,height:11},2.6,2.6,cv.BORDER_DEFAULT);
        cv.addWeighted(this.small,1,this.blur,-.8,96,this.filtered);
        for(const [label,ref] of this.refs) {
          cv.matchTemplate(this.filtered,ref,this.out,cv.TM_CCOEFF_NORMED);
          const {maxVal,maxLoc}=cv.minMaxLoc(this.out);
          if(maxVal>best[label][0]) best[label]=[maxVal,(maxLoc.x+11)/k,(maxLoc.y+11)/k,22/k,size];
        }
      }
      const peak=best.reduce((a,b)=>a[0]>=b[0]?a:b);
      if(peak[0]>=.63) {
        this.lockedScale=peak[4];
        this.lockedUntil=t+.6;
      }
      return best;
    }
    rotation(src,t,cap) {
      let [strength,x,y,side]=cap;
      if (this.track) {
        const [last,px,py,ps]=this.track;
        if (t-last>.48 || Math.hypot(x-px,y-py)>.22*ps || Math.abs(side-ps)>.26*ps) {
          this.reset();
        } else {
          x=.65*px+.35*x; y=.65*py+.35*y; side=.8*ps+.2*side;
        }
      }
      if (strength>=.69) this.track=[t,x,y,side];
      else if (!this.track || strength<.51) {this.prev=null; return 0;}
      else this.track=[this.track[0],x,y,side];
      const [heading,quality]=pose(src,x,y,side);
      let angle=0;
      if (this.prev) {
        const [then,prevAngle,prevQuality]=this.prev;
        const dt=t-then, delta=heading-prevAngle;
        if (dt>0 && dt<=.28 && Math.min(quality,prevQuality)>=145 &&
            Math.max(quality,prevQuality)>=200 && Math.abs(delta)>=4 &&
            Math.abs(delta)<=Math.min(67,530*dt+4)) {
          angle=delta;
          this.motion.push([t,angle,Math.max(quality,prevQuality)]);
        }
      }
      this.prev=[t,heading,quality];
      while (this.motion.length && t-this.motion[0][0]>.42) this.motion.shift();
      // En az iki tutarlı ölçüm dönüşü desteklemeli.
      if (angle) {
        const sign=Math.sign(angle);
        let n=0,total=0,peak=0;
        for(const [,a,q] of this.motion) {
          if(a*sign>0) { n++; total+=Math.abs(a); peak=Math.max(peak,q); }
        }
        if(n>=2 && total>=28 && peak>=240) this.until[sign>0?0:1]=t+.48;
      }
      return angle;
    }
    update(src,t) {
      if (this.last!==null && (t<=this.last || t-this.last>.55)) this.reset();
      const matches=this.match(src,t);
      const scores=matches.map(([v],i)=>score(v,i===1 ? .75 : .69));
      const angle=this.rotation(src,t,matches[2]);
      this.last=t;
      const win=scores.indexOf(Math.max(...scores));
      let box=null;
      if(scores[win]>=.5) {
        const [,x,y,s]=matches[win], w=src.cols, h=src.rows;
        box=[Math.max(0,(x-s/2)/w),Math.max(0,(y-s/2)/h),s/w,s/h];
      }
      return {base:scores[0], loaded:scores[1], cap:scores[2],
              cw:+(t<=this.until[0]), ccw:+(t<=this.until[1]), angle, box};
    }
  };
})();
