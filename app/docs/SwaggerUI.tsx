"use client";

import SwaggerUIComponent from "swagger-ui-react";
import "swagger-ui-react/swagger-ui.css";

interface Props {
  spec: Record<string, unknown>;
}

export default function SwaggerUI({ spec }: Props) {
  return <SwaggerUIComponent spec={spec} />;
}
