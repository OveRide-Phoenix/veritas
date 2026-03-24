import React from 'react'

interface IconProps {
  name: string
  filled?: boolean
  className?: string
  size?: number
}

export default function Icon({ name, filled = false, className = '', size }: IconProps): React.JSX.Element {
  return (
    <span
      className={`material-symbols-outlined${filled ? ' filled' : ''}${className ? ' ' + className : ''}`}
      style={size ? { fontSize: size } : undefined}
    >
      {name}
    </span>
  )
}
