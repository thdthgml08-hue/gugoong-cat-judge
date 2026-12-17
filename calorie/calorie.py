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

# ---------- 2단계: 운동 추천 ----------
# 운동 강도(MET): 숫자가 클수록 힘든 운동
exercises = {
    "걷기": 3.5,
    "자전거": 7,
    "달리기": 10,
}


def ask_number(question):
    """숫자를 넣을 때까지 계속 물어봐."""
    while True:
        answer = input(question).strip()
        if answer.isdigit() and int(answer) > 0:
            return int(answer)
        print("  숫자로 넣어줘!")


weight = ask_number("\n몸무게는 몇 kg? ")
goal = ask_number("하루 목표 칼로리는? (모르면 1800) ")

extra = total - goal  # 목표보다 더 먹은 칼로리

if extra <= 0:
    print(f"\n잘했어! 목표보다 {-extra}kcal 덜 먹었어 🎉")
else:
    print(f"\n목표보다 {extra}kcal 더 먹었어. 이만큼 움직이면 돼:")
    for name, met in exercises.items():
        kcal_per_minute = met * weight / 60  # 1분에 빠지는 칼로리
        minutes = round(extra / kcal_per_minute)
        print(f"  - {name} {minutes}분")
    print("무리하지 말고, 나눠서 해도 괜찮아 💪")
