# 칼로리 계산기 - 1단계
# 먹은 음식 이름과 개수를 넣으면 칼로리를 더해서 보여줘.

# 음식 이름: 1개(1인분)당 칼로리
foods = {
    "밥": 300,
    "계란": 70,
    "라면": 500,
    "바나나": 90,
    "우유": 130,
    "김치": 15,
}

total = 0  # 오늘 먹은 칼로리 합계

print("=== 칼로리 계산기 ===")
print("아는 음식:", ", ".join(foods))
print("다 먹었으면 '끝' 이라고 입력해줘.\n")

while True:
    name = input("먹은 음식: ").strip()

    if name == "끝":
        break

    if name not in foods:
        print("  앗, 그 음식은 아직 몰라 😢\n")
        continue

    count = input("  몇 개(몇 인분)? ").strip()
    if not count.isdigit():
        print("  숫자로 넣어줘!\n")
        continue

    kcal = foods[name] * int(count)
    total += kcal
    print(f"  → {name} {count}개 = {kcal}kcal (지금까지 {total}kcal)\n")

print(f"\n오늘 합계: {total}kcal")
