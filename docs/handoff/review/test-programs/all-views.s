# Demo program that drives every Venus view, then spins forever so the
# debugger can be paused with all views populated.
.text
main:
    # LED matrix: copy 10x10 logo from .data
    li a0, 0x100
    la s0, logo
    li s2, 0
    li s3, 10
led_outer:
    li s1, 0
led_inner:
    lw a2, 0(s0)
    slli a1, s2, 16
    or a1, a1, s1
    ecall
    addi s0, s0, 4
    addi s1, s1, 1
    bne s1, s3, led_inner
    addi s2, s2, 1
    bne s2, s3, led_outer

    # Robot: draw a face
    li a0, 0x110
    li a1, 2
    li a2, 0x0ff0
    ecall
    li a1, 3
    li a2, 0x1ff8
    ecall
    li a1, 4
    li a2, 0x2004
    ecall
    li a1, 6
    li a2, 0x0810
    ecall
    li a1, 7
    li a2, 0x1c38
    ecall

    # Seven segment board
    li a0, 0x120
    li a1, 0b0110011001011011
    li a2, 0b1111111111111111
    ecall

    # Terminal: print a string and a number
    li a0, 4
    la a1, msg
    ecall
    li a0, 1
    li a1, 42
    ecall

    # Leave something on the stack for the memory view
    addi sp, sp, -16
    li t0, 0xCAFEBABE
    sw t0, 0(sp)
    li t1, 1234
    sw t1, 4(sp)
spin:
    addi t2, t2, 1
    j spin

.data
msg: .asciiz "Hello from Venus! "
logo:
.word 0x00000000
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x00000000
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x00000000
.word 0x00000000
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x00000000
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
.word 0x00000000
.word 0x00000000
.word 0x00000000
.word 0x002A3172
.word 0x002A3172
.word 0x00000000
.word 0x00000000
.word 0x002A3172
.word 0x002A3172
.word 0x00000000
.word 0x00000000
.word 0x00F6B21A
.word 0x00000000
.word 0x00000000
.word 0x002A3172
.word 0x00F6B21A
.word 0x00000000
.word 0x00000000
.word 0x00000000
.word 0x00000000
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00000000
.word 0x00000000
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00000000
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00000000
.word 0x00000000
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00000000
.word 0x00000000
.word 0x002A3172
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00000000
.word 0x00000000
.word 0x002A3172
.word 0x002A3172
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00F6B21A
.word 0x00000000
.word 0x00000000
.word 0x002A3172
.word 0x002A3172
.word 0x002A3172
