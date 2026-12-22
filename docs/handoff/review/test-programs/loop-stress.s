# Loop stress: 100000 iterations of addi/bne (~200k instructions), no ecalls, then exit.
.text
main:
    li t0, 0
    li t1, 100000
loop:
    addi t0, t0, 1
    bne t0, t1, loop
    li a0, 10
    ecall
