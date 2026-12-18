// Direct translation of Form1.inserting; includes its rectangular spiral overdraw.
export function inserting(width, height, insertion, drawPreview) {


		let val = {X: 0, Y: 0};
		let val2 = {X: width, Y: height};
		let num = width * height;
		switch (insertion)
		{
		default:
			return;
		case 0:
		{
			for (let num62 = 0; num62 < height; num62++)
			{
				for (let num63 = 0; num63 < width; num63++)
				{
					drawPreview(num63, num62);
				}
			}
			return;
		}
		case 1:
		{
			for (let num42 = width - 1; num42 >= 0; num42--)
			{
				for (let num43 = 0; num43 < height; num43++)
				{
					drawPreview(num42, num43);
				}
			}
			return;
		}
		case 2:
		{
			for (let num52 = height - 1; num52 >= 0; num52--)
			{
				for (let num53 = width - 1; num53 >= 0; num53--)
				{
					drawPreview(num53, num52);
				}
			}
			return;
		}
		case 3:
		{
			for (let l = 0; l < width; l++)
			{
				for (let num35 = height - 1; num35 >= 0; num35--)
				{
					drawPreview(l, num35);
				}
			}
			return;
		}
		case 4:
		{
			for (let num57 = 0; num57 < width; num57++)
			{
				for (let num58 = 0; num58 < height; num58++)
				{
					drawPreview(num57, num58);
				}
			}
			return;
		}
		case 5:
		{
			for (let num47 = 0; num47 < height; num47++)
			{
				for (let num48 = width - 1; num48 >= 0; num48--)
				{
					drawPreview(num48, num47);
				}
			}
			return;
		}
		case 6:
		{
			for (let num37 = width - 1; num37 >= 0; num37--)
			{
				for (let num38 = height - 1; num38 >= 0; num38--)
				{
					drawPreview(num37, num38);
				}
			}
			return;
		}
		case 7:
		{
			for (let num32 = height - 1; num32 >= 0; num32--)
			{
				for (let j = 0; j < width; j++)
				{
					drawPreview(j, num32);
				}
			}
			return;
		}
		case 8:
		{
			for (let num59 = 0; num59 < height; num59++)
			{
				if (num59 % 2 == 0)
				{
					for (let num60 = 0; num60 < width; num60++)
					{
						drawPreview(num60, num59);
					}
					continue;
				}
				for (let num61 = width - 1; num61 >= 0; num61--)
				{
					drawPreview(num61, num59);
				}
			}
			return;
		}
		case 9:
		{
			for (let num54 = width - 1; num54 >= 0; num54--)
			{
				if (num54 % 2 == 0)
				{
					for (let num55 = 0; num55 < height; num55++)
					{
						drawPreview(num54, num55);
					}
				}
				else
				{
					for (let num56 = height - 1; num56 >= 0; num56--)
					{
						drawPreview(num54, num56);
					}
				}
			}
			return;
		}
		case 10:
		{
			for (let num49 = height - 1; num49 >= 0; num49--)
			{
				if (num49 % 2 == 0)
				{
					for (let num50 = width - 1; num50 >= 0; num50--)
					{
						drawPreview(num50, num49);
					}
				}
				else
				{
					for (let num51 = 0; num51 < width; num51++)
					{
						drawPreview(num51, num49);
					}
				}
			}
			return;
		}
		case 11:
		{
			for (let num44 = 0; num44 < width; num44++)
			{
				if (num44 % 2 == 0)
				{
					for (let num45 = height - 1; num45 >= 0; num45--)
					{
						drawPreview(num44, num45);
					}
				}
				else
				{
					for (let num46 = 0; num46 < height; num46++)
					{
						drawPreview(num44, num46);
					}
				}
			}
			return;
		}
		case 12:
		{
			for (let num39 = 0; num39 < width; num39++)
			{
				if (num39 % 2 == 0)
				{
					for (let num40 = 0; num40 < height; num40++)
					{
						drawPreview(num39, num40);
					}
					continue;
				}
				for (let num41 = height - 1; num41 >= 0; num41--)
				{
					drawPreview(num39, num41);
				}
			}
			return;
		}
		case 13:
		{
			for (let m = 0; m < height; m++)
			{
				if (m % 2 == 0)
				{
					for (let num36 = width - 1; num36 >= 0; num36--)
					{
						drawPreview(num36, m);
					}
				}
				else
				{
					for (let n = 0; n < width; n++)
					{
						drawPreview(n, m);
					}
				}
			}
			return;
		}
		case 14:
		{
			for (let num33 = width - 1; num33 >= 0; num33--)
			{
				if (num33 % 2 == 0)
				{
					for (let num34 = height - 1; num34 >= 0; num34--)
					{
						drawPreview(num33, num34);
					}
				}
				else
				{
					for (let k = 0; k < height; k++)
					{
						drawPreview(num33, k);
					}
				}
			}
			return;
		}
		case 15:
		{
			for (let num30 = height - 1; num30 >= 0; num30--)
			{
				if (num30 % 2 == 0)
				{
					for (let i = 0; i < width; i++)
					{
						drawPreview(i, num30);
					}
				}
				else
				{
					for (let num31 = width - 1; num31 >= 0; num31--)
					{
						drawPreview(num31, num30);
					}
				}
			}
			return;
		}
		case 16:
			while (num > 0)
			{
				let num26 = val.X;
				while (num26 < val2.X)
				{
					drawPreview(num26, val.Y);
					num26++;
					num--;
				}
				val.Y += 1;
				let num27 = val.Y;
				while (num27 < val2.Y)
				{
					drawPreview(val2.X - 1, num27);
					num27++;
					num--;
				}
				val2.X -= 1;
				let num28 = val2.X - 1;
				while (num28 >= val.X)
				{
					drawPreview(num28, val2.Y - 1);
					num28--;
					num--;
				}
				val2.Y -= 1;
				let num29 = val2.Y - 1;
				while (num29 >= val.Y)
				{
					drawPreview(val.X, num29);
					num29--;
					num--;
				}
				val.X += 1;
			}
			return;
		case 17:
			while (num > 0)
			{
				let num22 = val.Y;
				while (num22 < val2.Y)
				{
					drawPreview(val2.X - 1, num22);
					num22++;
					num--;
				}
				val2.X -= 1;
				let num23 = val2.X - 1;
				while (num23 >= val.X)
				{
					drawPreview(num23, val2.Y - 1);
					num23--;
					num--;
				}
				val2.Y -= 1;
				let num24 = val2.Y - 1;
				while (num24 >= val.Y)
				{
					drawPreview(val.X, num24);
					num24--;
					num--;
				}
				val.X += 1;
				let num25 = val.X;
				while (num25 < val2.X)
				{
					drawPreview(num25, val.Y);
					num25++;
					num--;
				}
				val.Y += 1;
			}
			return;
		case 18:
			while (num > 0)
			{
				let num18 = val2.X - 1;
				while (num18 >= val.X)
				{
					drawPreview(num18, val2.Y - 1);
					num18--;
					num--;
				}
				val2.Y -= 1;
				let num19 = val2.Y - 1;
				while (num19 >= val.Y)
				{
					drawPreview(val.X, num19);
					num19--;
					num--;
				}
				val.X += 1;
				let num20 = val.X;
				while (num20 < val2.X)
				{
					drawPreview(num20, val.Y);
					num20++;
					num--;
				}
				val.Y += 1;
				let num21 = val.Y;
				while (num21 < val2.Y)
				{
					drawPreview(val2.X - 1, num21);
					num21++;
					num--;
				}
				val2.X -= 1;
			}
			return;
		case 19:
			while (num > 0)
			{
				let num14 = val2.Y - 1;
				while (num14 >= val.Y)
				{
					drawPreview(val.X, num14);
					num14--;
					num--;
				}
				val.X += 1;
				let num15 = val.X;
				while (num15 < val2.X)
				{
					drawPreview(num15, val.Y);
					num15++;
					num--;
				}
				val.Y += 1;
				let num16 = val.Y;
				while (num16 < val2.Y)
				{
					drawPreview(val2.X - 1, num16);
					num16++;
					num--;
				}
				val2.X -= 1;
				let num17 = val2.X - 1;
				while (num17 >= val.X)
				{
					drawPreview(num17, val2.Y - 1);
					num17--;
					num--;
				}
				val2.Y -= 1;
			}
			return;
		case 20:
			while (num > 0)
			{
				let num10 = val2.X - 1;
				while (num10 >= val.X)
				{
					drawPreview(num10, val.Y);
					num10--;
					num--;
				}
				val.Y += 1;
				let num11 = val.Y;
				while (num11 < val2.Y)
				{
					drawPreview(val.X, num11);
					num11++;
					num--;
				}
				val.X += 1;
				let num12 = val.X;
				while (num12 < val2.X)
				{
					drawPreview(num12, val2.Y - 1);
					num12++;
					num--;
				}
				val2.Y -= 1;
				let num13 = val2.Y - 1;
				while (num13 >= val.Y)
				{
					drawPreview(val2.X - 1, num13);
					num13--;
					num--;
				}
				val2.X -= 1;
			}
			return;
		case 21:
			while (num > 0)
			{
				let num6 = val.Y;
				while (num6 < val2.Y)
				{
					drawPreview(val.X, num6);
					num6++;
					num--;
				}
				val.X += 1;
				let num7 = val.X;
				while (num7 < val2.X)
				{
					drawPreview(num7, val2.Y - 1);
					num7++;
					num--;
				}
				val2.Y -= 1;
				let num8 = val2.Y - 1;
				while (num8 >= val.Y)
				{
					drawPreview(val2.X - 1, num8);
					num8--;
					num--;
				}
				val2.X -= 1;
				let num9 = val2.X - 1;
				while (num9 >= val.X)
				{
					drawPreview(num9, val.Y);
					num9--;
					num--;
				}
				val.Y += 1;
			}
			return;
		case 22:
			while (num > 0)
			{
				let num2 = val.X;
				while (num2 < val2.X)
				{
					drawPreview(num2, val2.Y - 1);
					num2++;
					num--;
				}
				val2.Y -= 1;
				let num3 = val2.Y - 1;
				while (num3 >= val.Y)
				{
					drawPreview(val2.X - 1, num3);
					num3--;
					num--;
				}
				val2.X -= 1;
				let num4 = val2.X - 1;
				while (num4 >= val.X)
				{
					drawPreview(num4, val.Y);
					num4--;
					num--;
				}
				val.Y += 1;
				let num5 = val.Y;
				while (num5 < val2.Y)
				{
					drawPreview(val.X, num5);
					num5++;
					num--;
				}
				val.X += 1;
			}
			return;
		case 23:
			break;
		}
		while (num > 0)
		{
			let num64 = val2.Y - 1;
			while (num64 >= val.Y)
			{
				drawPreview(val2.X - 1, num64);
				num64--;
				num--;
			}
			val2.X -= 1;
			let num65 = val2.X - 1;
			while (num65 >= val.X)
			{
				drawPreview(num65, val.Y);
				num65--;
				num--;
			}
			val.Y += 1;
			let num66 = val.Y;
			while (num66 < val2.Y)
			{
				drawPreview(val.X, num66);
				num66++;
				num--;
			}
			val.X += 1;
			let num67 = val.X;
			while (num67 < val2.X)
			{
				drawPreview(num67, val2.Y - 1);
				num67++;
				num--;
			}
			val2.Y -= 1;
		}
	}
