# LED stress: 100 passes over a 32x32 matrix, color depends on pass, then exit.
.text
main:
    li s2, 0          # pass
    li s3, 100
    li s4, 32
pass:
    li s0, 0          # y
row:
    li s1, 0          # x
col:
    li a0, 0x100
    slli a1, s0, 16
    or a1, a1, s1
    slli a2, s2, 3    # color from pass
    ecall
    addi s1, s1, 1
    bne s1, s4, col
    addi s0, s0, 1
    bne s0, s4, row
    addi s2, s2, 1
    bne s2, s3, pass
    li a0, 10
    ecall
